export interface ActivityDto {
  name: string;
  desc: string;
  cover: string;
  startDate: Date | null;
  endDate: Date | null;
  sentenceCount: number;
  learntCount: number;
}
