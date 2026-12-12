#!/usr/bin/env bash
set -Eeuo pipefail

# Initialize the data directory in staging. An interrupted MySQL first boot
# must never be mistaken for an initialized database on the next start.
volume=/var/lib/mysql
datadir=$volume/data
secrets=$volume/credentials
if [[ ${1:-} == seed-demo ]]; then
  export DATABASE_URL="mysql://ccc:$(<"$secrets/mysql-app")@127.0.0.1:3306/ahnu_ccc"
  exec gosu ccc node dist/seed-demo.js
fi
install -d -m 700 "$secrets"
if [[ -d "$volume/mysql" ]]; then
  echo "Use a separate backend volume and import the existing MySQL database." >&2
  exit 1
fi

create_password() {
  local path=$secrets/$1
  if [[ ! -f "$path" ]]; then
    if [[ -d "$datadir" ]]; then
      echo "Missing credential file: $path. Restore it from backup." >&2
      exit 1
    fi
    (umask 077; openssl rand -hex 24 > "$path.tmp")
    mv "$path.tmp" "$path"
  fi
}
create_password mysql-root
create_password mysql-app
if [[ -z "${SUPER_ADMIN_PASSWORD:-}" ]]; then
  if [[ ! -d "$datadir" || -f "$secrets/admin-initial" ]]; then
    create_password admin-initial
    SUPER_ADMIN_PASSWORD=$(<"$secrets/admin-initial")
  fi
fi

export MYSQL_DATABASE=ahnu_ccc MYSQL_USER=ccc MYSQL_ROOT_HOST=localhost
export MYSQL_PASSWORD=$(<"$secrets/mysql-app")
export MYSQL_ROOT_PASSWORD=$(<"$secrets/mysql-root")
export DATABASE_URL="mysql://ccc:$MYSQL_PASSWORD@127.0.0.1:3306/ahnu_ccc"

db_pid=
worker_pid=
stop() {
  trap - EXIT TERM INT
  if [[ -n "$worker_pid" ]]; then
    kill -TERM "$worker_pid" 2>/dev/null || true
    wait "$worker_pid" 2>/dev/null || true
  fi
  if [[ -n "$db_pid" ]]; then
    kill -TERM "$db_pid" 2>/dev/null || true
    wait "$db_pid" 2>/dev/null || true
  fi
}
trap stop EXIT
trap 'exit 0' TERM INT

start_db() {
  docker-entrypoint.sh mysqld --datadir="$1" --bind-address=127.0.0.1 --mysqlx=OFF &
  db_pid=$!
  # The official entrypoint's temporary setup server only accepts Unix sockets.
  until mysqladmin --protocol=TCP -h127.0.0.1 ping --silent >/dev/null 2>&1; do
    kill -0 "$db_pid" 2>/dev/null || { wait "$db_pid"; return 1; }
    sleep 1
  done
  MYSQL_PWD="$MYSQL_PASSWORD" mysql -h127.0.0.1 -uccc ahnu_ccc -e 'SELECT 1' >/dev/null
}
if [[ ! -d "$datadir" ]]; then
  # Only this private staging directory is disposable; committed data is separate.
  rm -rf -- "$volume/initializing"
  start_db "$volume/initializing"
  kill -TERM "$db_pid"
  wait "$db_pid"
  db_pid=
  mv "$volume/initializing" "$datadir"
fi
start_db "$datadir"
unset MYSQL_PASSWORD MYSQL_ROOT_PASSWORD
chown ccc:ccc uploads private-exchange-media portfolio-uploads
gosu ccc ./node_modules/.bin/prisma migrate deploy &
worker_pid=$!
wait "$worker_pid"
if [[ -n "${SUPER_ADMIN_PASSWORD:-}" ]]; then
  SUPER_ADMIN_PASSWORD="$SUPER_ADMIN_PASSWORD" gosu ccc node dist/bootstrap-admin.js &
  worker_pid=$!
  wait "$worker_pid"
fi
unset SUPER_ADMIN_PASSWORD
gosu ccc node dist/main.js &
worker_pid=$!
wait -n "$db_pid" "$worker_pid"
echo "A backend process exited; stopping the container." >&2
exit 1
