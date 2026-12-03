import { Outlet, useLocation } from "react-router-dom";

export function PageOutlet() {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="page-enter">
      <Outlet />
    </div>
  );
}
