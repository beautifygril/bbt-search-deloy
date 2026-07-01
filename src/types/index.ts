export interface SearchResultItem {
  id: string;
  lineIndex: number;
  episodeCode: string;
  displayTime: string;
  textEn: string;
  textZh: string;
  thumbnailUrl: string;
  startTime: number;
  endTime: number;
  videoObjectKey: string | null;
  videoUrl: string | null;
}
