import React, { useRef, useState } from 'react';
import { Upload, X, FileText, Image as ImageIcon } from 'lucide-react';

interface DocumentUploadProps {
  onChange: (file: File | null) => void;
  selectedFile: File | null;
  maxSizeMB?: number;
}

export function DocumentUpload({
  onChange,
  selectedFile,
  maxSizeMB = 5,
}: DocumentUploadProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const validateAndSetFile = (file: File) => {
    // Check size
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      alert(`File is too large. Max size allowed is ${maxSizeMB}MB.`);
      return;
    }

    // Check MIME type (images, PDFs, text, zip, xlsx, docx)
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    if (!allowedTypes.includes(file.type)) {
      alert('Unsupported file type. Please upload an image, PDF, or document.');
      return;
    }

    onChange(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const isImage = selectedFile?.type.startsWith('image/');

  return (
    <div className="w-full flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider pl-1">
        Optional Receipt / Document
      </label>
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-200 ${
          isDragActive
            ? 'border-brand-purple bg-brand-purple/5'
            : 'border-white/10 bg-white/2 hover:border-white/20 hover:bg-white/4'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          onChange={handleFileInput}
        />

        {selectedFile ? (
          <div className="flex items-center justify-between w-full gap-4 p-2 bg-white/5 rounded-lg border border-white/5">
            <div className="flex items-center gap-3 truncate">
              {isImage ? (
                <ImageIcon className="h-8 w-8 text-brand-cyan shrink-0" />
              ) : (
                <FileText className="h-8 w-8 text-brand-purple shrink-0" />
              )}
              <div className="truncate text-left">
                <p className="text-sm font-medium text-white truncate max-w-[180px] sm:max-w-[300px]">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-gray-400">
                  {formatSize(selectedFile.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearFile}
              className="p-1 hover:bg-white/10 rounded-full transition-colors"
            >
              <X className="h-4 w-4 text-gray-400 hover:text-white" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center text-center gap-2">
            <div className="p-3 bg-white/5 rounded-full border border-white/5 text-gray-400">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-200">
                Drag & drop your receipt, or{' '}
                <span className="text-brand-indigo font-semibold">browse</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Supports Images and PDFs up to {maxSizeMB}MB
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
