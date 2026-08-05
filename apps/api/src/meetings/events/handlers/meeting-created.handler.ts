import { Logger } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { MeetingCreatedEvent } from '../../domain/events/meeting-created.event';

@EventsHandler(MeetingCreatedEvent)
export class MeetingCreatedHandler implements IEventHandler<MeetingCreatedEvent> {
  private readonly logger = new Logger(MeetingCreatedHandler.name);

  handle(event: MeetingCreatedEvent): void {
    this.logger.debug(`Meeting ${event.meetingId} created for owner ${event.ownerId}`);
  }
}
