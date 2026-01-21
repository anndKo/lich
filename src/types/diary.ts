export interface DiaryEntry {
  id: string;
  user_id: string;
  entry_date: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface DiaryImage {
  id: string;
  diary_entry_id: string;
  user_id: string;
  file_path: string;
  file_name: string;
  file_size: number;
  created_at: string;
}
