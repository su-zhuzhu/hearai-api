export interface DictDto {
  word: string;
  translation: string;
  ukPhonetic: string;
  usPhonetic: string;
  pronUrl: string | null;
}

export interface DictPronDto {
  pronUrl: string | null;
}
