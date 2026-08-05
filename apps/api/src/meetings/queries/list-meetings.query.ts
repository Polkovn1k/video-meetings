export class ListMeetingsQuery {
  constructor(
    public readonly ownerId: string,
    public readonly limit?: number,
  ) {}
}
