CREATE TABLE ProfileLike (
  actorId INTEGER NOT NULL,
  targetId INTEGER NOT NULL,
  weight INTEGER NOT NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (actorId, targetId),
  INDEX ProfileLike_targetId_idx (targetId),
  CONSTRAINT ProfileLike_actorId_fkey FOREIGN KEY (actorId) REFERENCES User(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT ProfileLike_targetId_fkey FOREIGN KEY (targetId) REFERENCES User(id) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE CompetitionActivity (
  id INTEGER NOT NULL AUTO_INCREMENT,
  competitionId INTEGER NOT NULL,
  userId INTEGER NOT NULL,
  kind ENUM('VIEW','DISCUSSION','FOLLOW','APPLY','JOIN') NOT NULL,
  body TEXT NULL,
  createdAt DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX CompetitionActivity_competitionId_kind_createdAt_idx (competitionId,kind,createdAt),
  INDEX CompetitionActivity_userId_idx (userId),
  CONSTRAINT CompetitionActivity_competitionId_fkey FOREIGN KEY (competitionId) REFERENCES Competition(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT CompetitionActivity_userId_fkey FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Legacy follows have no timestamp. They contribute only to the all-time list.
INSERT INTO CompetitionActivity (competitionId,userId,kind,createdAt)
SELECT competitionId,userId,'FOLLOW',NULL FROM CompetitionFollow;
INSERT INTO CompetitionActivity (competitionId,userId,kind,createdAt)
SELECT t.competitionId,a.userId,'APPLY',a.createdAt FROM Application a JOIN Team t ON t.id=a.teamId;
INSERT INTO CompetitionActivity (competitionId,userId,kind,createdAt)
SELECT t.competitionId,m.userId,'JOIN',m.joinedAt FROM TeamMember m JOIN Team t ON t.id=m.teamId;
-- Preserve accepted applications whose member has since left.
INSERT INTO CompetitionActivity (competitionId,userId,kind,createdAt)
SELECT t.competitionId,a.userId,'JOIN',a.updatedAt FROM Application a JOIN Team t ON t.id=a.teamId
WHERE a.status='ACCEPTED' AND NOT EXISTS (SELECT 1 FROM TeamMember m WHERE m.teamId=t.id AND m.userId=a.userId);
