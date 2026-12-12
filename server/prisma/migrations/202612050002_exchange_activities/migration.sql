ALTER TABLE ExchangeRoom
  ADD COLUMN roomType VARCHAR(12) NOT NULL DEFAULT 'free',
  ADD COLUMN customAssociation VARCHAR(120),
  ADD COLUMN competitionId INT,
  ADD COLUMN activityId INT,
  ADD COLUMN demoKey VARCHAR(80),
  ADD UNIQUE INDEX ExchangeRoom_demoKey_key(demoKey),
  ADD CONSTRAINT ExchangeRoom_competitionId_fkey FOREIGN KEY (competitionId) REFERENCES Competition(id) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT ExchangeRoom_activityId_fkey FOREIGN KEY (activityId) REFERENCES ExchangeRoom(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE ExchangeMedia ADD COLUMN name VARCHAR(180);
CREATE TABLE ExchangeRegistration (
  roomId INT NOT NULL, userId INT NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY(roomId,userId), INDEX ExchangeRegistration_userId_idx(userId),
  CONSTRAINT ExchangeRegistration_roomId_fkey FOREIGN KEY (roomId) REFERENCES ExchangeRoom(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT ExchangeRegistration_userId_fkey FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
