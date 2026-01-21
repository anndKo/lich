import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DiaryImage } from "@/types/diary";

interface CachedImageData {
  images: DiaryImage[];
  urls: string[];
  timestamp: number;
}

// Global cache to persist across component remounts
const globalImageCache: Record<string, CachedImageData> = {};
const CACHE_DURATION = 55 * 60 * 1000; // 55 minutes (signed URLs expire in 1 hour)

export const useImageCache = () => {
  const [entryImages, setEntryImages] = useState<Record<string, { images: DiaryImage[]; urls: string[] }>>(
    // Initialize with valid cached data
    Object.fromEntries(
      Object.entries(globalImageCache)
        .filter(([_, data]) => Date.now() - data.timestamp < CACHE_DURATION)
        .map(([key, data]) => [key, { images: data.images, urls: data.urls }])
    )
  );
  const [loadingImages, setLoadingImages] = useState<Set<string>>(new Set());
  const loadingRef = useRef<Set<string>>(new Set());

  const fetchImagesForEntry = useCallback(async (entryId: string): Promise<void> => {
    // Check if already loading
    if (loadingRef.current.has(entryId)) return;
    
    // Check global cache first
    const cached = globalImageCache[entryId];
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      setEntryImages((prev) => ({
        ...prev,
        [entryId]: { images: cached.images, urls: cached.urls },
      }));
      return;
    }

    loadingRef.current.add(entryId);
    setLoadingImages((prev) => new Set(prev).add(entryId));

    try {
      const { data, error } = await supabase
        .from("diary_images")
        .select("*")
        .eq("diary_entry_id", entryId);

      if (!error && data && data.length > 0) {
        // Batch signed URL requests
        const signedUrlPromises = data.map((image) =>
          supabase.storage
            .from("diary-images")
            .createSignedUrl(image.file_path, 3600)
        );

        const results = await Promise.all(signedUrlPromises);
        const urls = results
          .map((r) => r.data?.signedUrl)
          .filter((url): url is string => !!url);

        const cacheData: CachedImageData = {
          images: data,
          urls,
          timestamp: Date.now(),
        };
        
        globalImageCache[entryId] = cacheData;
        setEntryImages((prev) => ({
          ...prev,
          [entryId]: { images: data, urls },
        }));
      } else {
        const emptyData: CachedImageData = {
          images: [],
          urls: [],
          timestamp: Date.now(),
        };
        globalImageCache[entryId] = emptyData;
        setEntryImages((prev) => ({
          ...prev,
          [entryId]: { images: [], urls: [] },
        }));
      }
    } finally {
      loadingRef.current.delete(entryId);
      setLoadingImages((prev) => {
        const newSet = new Set(prev);
        newSet.delete(entryId);
        return newSet;
      });
    }
  }, []);

  const fetchImagesForEntries = useCallback(async (entryIds: string[]): Promise<void> => {
    const entriesToFetch = entryIds.filter((id) => {
      const cached = globalImageCache[id];
      if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        // Use cached data
        setEntryImages((prev) => ({
          ...prev,
          [id]: { images: cached.images, urls: cached.urls },
        }));
        return false;
      }
      return !loadingRef.current.has(id);
    });

    // Fetch all at once in parallel
    await Promise.all(entriesToFetch.map(fetchImagesForEntry));
  }, [fetchImagesForEntry]);

  const isLoading = useCallback((entryId: string) => {
    return loadingImages.has(entryId);
  }, [loadingImages]);

  const getEntryImages = useCallback((entryId: string) => {
    return entryImages[entryId] || { images: [], urls: [] };
  }, [entryImages]);

  const clearCache = useCallback((entryId?: string) => {
    if (entryId) {
      delete globalImageCache[entryId];
      setEntryImages((prev) => {
        const newState = { ...prev };
        delete newState[entryId];
        return newState;
      });
    } else {
      Object.keys(globalImageCache).forEach((key) => delete globalImageCache[key]);
      setEntryImages({});
    }
  }, []);

  return {
    entryImages,
    loadingImages,
    fetchImagesForEntry,
    fetchImagesForEntries,
    isLoading,
    getEntryImages,
    clearCache,
  };
};
