import { AggregateRoot } from '@nestjs/cqrs';
import { MeetingCreatedEvent } from './events/meeting-created.event';
import { InvalidMeetingError } from './invalid-meeting.error';

interface ScheduleMeetingProps {
  id: string;
  title: string;
  date: Date;
  participants: string[];
  ownerId: string;
}

export class Meeting extends AggregateRoot {
  private constructor(
    public readonly id: string,
    public readonly title: string,
    public readonly date: Date,
    public readonly participants: string[],
    public readonly ownerId: string,
  ) {
    super();
  }

  static schedule(props: ScheduleMeetingProps): Meeting {
    if (props.date.getTime() < Date.now()) {
      throw new InvalidMeetingError('Meeting date cannot be in the past');
    }
    if (props.participants.length === 0) {
      throw new InvalidMeetingError('Meeting must have at least one participant');
    }

    const meeting = new Meeting(
      props.id,
      props.title,
      props.date,
      props.participants,
      props.ownerId,
    );
    meeting.apply(new MeetingCreatedEvent(meeting.id, meeting.ownerId));
    return meeting;
  }
}
