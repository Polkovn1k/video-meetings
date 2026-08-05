export interface MeetingResponse {
  id: string;
  title: string;
  date: string;
  participants: string[];
}

interface MeetingLike {
  id: string;
  title: string;
  date: Date;
  participants: string[];
}

export function toMeetingResponse(meeting: MeetingLike): MeetingResponse {
  return {
    id: meeting.id,
    title: meeting.title,
    date: meeting.date.toISOString(),
    participants: meeting.participants,
  };
}
