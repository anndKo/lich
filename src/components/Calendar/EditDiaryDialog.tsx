import { useState, useEffect } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { Upload, X, Image as ImageIcon, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DiaryEntry, DiaryImage } from "@/types/diary";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface EditDiaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: DiaryEntry | null;
  onUpdate: () => void;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const EditDiaryDialog = ({
  open,
  onOpenChange,
  entry,
  onUpdate,
}: EditDiaryDialogProps) => {
  const [content, setContent] = useState("");
  const [existingImages, setExistingImages] = useState<DiaryImage[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [imagesToDelete, setImagesToDelete] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingImages, setIsLoadingImages] = useState(false);

  useEffect(() => {
    if (entry && open) {
      setContent(entry.content);
      setNewImages([]);
      setImagesToDelete([]);
      fetchExistingImages();
    }
  }, [entry, open]);

  const fetchExistingImages = async () => {
    if (!entry) return;
    setIsLoadingImages(true);
    
    const { data, error } = await supabase
      .from("diary_images")
      .select("*")
      .eq("diary_entry_id", entry.id);

    if (error) {
      console.error("Error fetching images:", error);
    } else {
      setExistingImages(data || []);
    }
    setIsLoadingImages(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter((file) => {
      if (file.size > MAX_FILE_SIZE) {
        toast.error(`${file.name} vượt quá 10MB`);
        return false;
      }
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name} không phải là ảnh`);
        return false;
      }
      return true;
    });
    setNewImages((prev) => [...prev, ...validFiles]);
  };

  const removeNewImage = (index: number) => {
    setNewImages((prev) => prev.filter((_, i) => i !== index));
  };

  const markImageForDeletion = (imageId: string) => {
    setImagesToDelete((prev) => [...prev, imageId]);
    setExistingImages((prev) => prev.filter((img) => img.id !== imageId));
  };

  const getImageUrl = (filePath: string) => {
    const { data } = supabase.storage
      .from("diary-images")
      .getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !entry) return;

    setIsLoading(true);

    try {
      // Update diary content
      const { error: updateError } = await supabase
        .from("diary_entries")
        .update({ content: content.trim() })
        .eq("id", entry.id);

      if (updateError) throw updateError;

      // Delete marked images
      for (const imageId of imagesToDelete) {
        const imageToDelete = existingImages.find((img) => img.id === imageId);
        if (imageToDelete) {
          await supabase.storage
            .from("diary-images")
            .remove([imageToDelete.file_path]);
          await supabase.from("diary_images").delete().eq("id", imageId);
        }
      }

      // Upload new images
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        for (const file of newImages) {
          const fileExt = file.name.split(".").pop();
          const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
          const filePath = `${userData.user.id}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from("diary-images")
            .upload(filePath, file);

          if (uploadError) {
            console.error("Upload error:", uploadError);
            continue;
          }

          await supabase.from("diary_images").insert({
            diary_entry_id: entry.id,
            user_id: userData.user.id,
            file_path: filePath,
            file_name: file.name,
            file_size: file.size,
          });
        }
      }

      toast.success("Đã cập nhật nhật ký!");
      onUpdate();
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error("Không thể cập nhật nhật ký");
    } finally {
      setIsLoading(false);
    }
  };

  if (!entry) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa nhật ký</DialogTitle>
          <p className="text-sm text-muted-foreground capitalize">
            {format(new Date(entry.entry_date), "EEEE, d MMMM yyyy", { locale: vi })}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="edit-content">Nội dung nhật ký</Label>
            <Textarea
              id="edit-content"
              placeholder="Hôm nay bạn có gì muốn ghi lại..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[150px] resize-none"
              required
            />
          </div>

          {/* Existing Images */}
          {isLoadingImages ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : existingImages.length > 0 && (
            <div className="space-y-2">
              <Label>Ảnh hiện có</Label>
              <div className="grid grid-cols-3 gap-2">
                {existingImages.map((image) => (
                  <div key={image.id} className="relative group aspect-square">
                    <img
                      src={getImageUrl(image.file_path)}
                      alt={image.file_name}
                      className="w-full h-full object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => markImageForDeletion(image.id)}
                      className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* New Images Upload */}
          <div className="space-y-2">
            <Label>Thêm ảnh mới</Label>
            <div className="flex flex-wrap gap-2">
              {newImages.map((file, index) => (
                <div key={index} className="relative group">
                  <img
                    src={URL.createObjectURL(file)}
                    alt={file.name}
                    className="w-16 h-16 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removeNewImage(index)}
                    className="absolute -top-1 -right-1 p-0.5 bg-destructive text-destructive-foreground rounded-full"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <label className="w-16 h-16 flex items-center justify-center border-2 border-dashed border-muted-foreground/30 rounded-lg cursor-pointer hover:border-primary transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="w-5 h-5 text-muted-foreground" />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">Ảnh tối đa 10MB mỗi ảnh</p>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Hủy
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                "Lưu thay đổi"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditDiaryDialog;
