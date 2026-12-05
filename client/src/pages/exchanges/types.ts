export interface Participant {
  id: number;
  name: string;
  avatar: string | null;
}
export interface ExchangeMedia {
  id: number;
  kind: "image" | "video" | "file";
  name?: string;
  url: string;
}
export interface Association {
  type: "none" | "custom" | "competition" | "activity";
  id: number | null;
  label: string;
}
export interface RoomSetup {
  roomType: "free" | "activity";
  association: Association;
}
export interface Room extends RoomSetup {
  coverUrl: string | null;
  registrationCount: number;
  id: number;
  schoolId: number;
  title: string;
  body: string;
  host: Participant;
  createdAt: string;
  endsAt: string;
  durationMinutes: number;
  status: "live" | "archived";
  voiceEnabled: boolean;
  speaker: Participant | null;
  media: ExchangeMedia[];
}
export interface Details extends Room {
  registered: boolean;
  comments: {
    id: number;
    body: string;
    author: Participant;
    createdAt: string;
  }[];
  requests: Participant[];
  requested: boolean;
}
export function formatTime(value: string) {
  return new Date(value).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
