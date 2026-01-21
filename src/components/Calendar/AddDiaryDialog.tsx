import { useState } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { Upload, X, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface AddDiaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: Date | null;
  onAddDiary: (content: string, date: Date, images: File[]) => Promise<void>;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const AddDiaryDialog = ({
  open,
  onOpenChange,
  selectedDate,
  onAddDiary,
}: AddDiaryDialogProps) => {
  const [content, setContent] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState(false);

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
    setImages((prev) => [...prev, ...validFiles]);
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !selectedDate) return;

    setIsLoading(true);
    try {
      await onAddDiary(content.trim(), selectedDate, images);
      setContent("");
      setImages([]);
      onOpenChange(false);
    } catch (error) {
      // Error is handled in parent
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      setContent("");
      setImages([]);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Viết nhật ký</DialogTitle>
          {selectedDate && (
            <p className="text-sm text-muted-foreground capitalize">
              {format(selectedDate, "EEEE, d MMMM yyyy", { locale: vi })}
            </p>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="content">Nội dung nhật ký</Label>
            <Textarea
              id="content"
              placeholder="Hôm nay bạn có gì muốn ghi lại..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[150px] resize-none"
              required
            />
          </div>

          {/* Image Upload */}
          <div className="space-y-2">
            <Label>Thêm ảnh (tùy chọn)</Label>
            <div className="flex flex-wrap gap-2">
              {images.map((file, index) => (
                <div key={index} className="relative group">
                  <img
                    src={URL.createObjectURL(file)}
                    alt={file.name}
                    className="w-16 h-16 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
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
              onClick={() => handleClose(false)}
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
                "Lưu nhật ký"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddDiaryDialog;
