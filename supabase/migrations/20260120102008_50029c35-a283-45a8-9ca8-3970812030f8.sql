-- Create storage bucket for diary images
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('diary-images', 'diary-images', false, 10485760);

-- Create table to track diary images
CREATE TABLE public.diary_images (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  diary_entry_id UUID NOT NULL REFERENCES public.diary_entries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on diary_images
ALTER TABLE public.diary_images ENABLE ROW LEVEL SECURITY;

-- RLS policies for diary_images
CREATE POLICY "Users can view their own diary images"
ON public.diary_images
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own diary images"
ON public.diary_images
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own diary images"
ON public.diary_images
FOR DELETE
USING (auth.uid() = user_id);

-- Storage policies for diary-images bucket
CREATE POLICY "Users can view their own diary images"
ON storage.objects
FOR SELECT
USING (bucket_id = 'diary-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can upload their own diary images"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'diary-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own diary images"
ON storage.objects
FOR DELETE
USING (bucket_id = 'diary-images' AND auth.uid()::text = (storage.foldername(name))[1]);