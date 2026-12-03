import React, { useState, useRef } from 'react';
import { apiRequest } from '../services/api';
import { useActionFeedback } from '../context/ActionFeedbackContext';

const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

function extractUidFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const m = url.match(/\/api\/v1\/media\/(?:private\/)?([a-f0-9]{12,32})\//i);
  return m ? m[1] : null;
}

/**
 * Reusable MinIO Object-Storage Drag-and-Drop Uploader
 * Supports:
 * - Drag & drop + file picker
 * - Direct presigned MinIO upload workflow (Authorize -> Presigned PUT with progress -> Verify & Record Metadata)
 * - Image preview, upload progress bar, retry on failure, safe replacement, and removal
 * - Single or multiple image uploads
 */
export default function MinioImageUploader({
  label = 'Image Upload',
  value = '',
  onChange,
  onMultiUpload,
  entityType = 'product',
  entityId = '',
  multiple = false,
  compact = false,
}) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [lastFailedFiles, setLastFailedFiles] = useState(null);
  const [lastMeta, setLastMeta] = useState(null);
  const inputRef = useRef(null);
  const { notifyAction, confirmAction } = useActionFeedback();

  const validateClientFile = (file) => {
    const name = (file.name || '').toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => name.endsWith(ext));
    if (!validExt) {
      throw new Error(`Unsupported file "${file.name}". Allowed: JPG, PNG, WebP.`);
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new Error(`"${file.name}" exceeds 8 MB maximum size.`);
    }
  };

  const uploadSingleViaPresigned = async (file, replaceUid) => {
    validateClientFile(file);
    // Standard multipart/form-data upload to /api/v1/uploads (compatible with LiteSpeed/ModSecurity & MinIO pipeline)
    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', entityType);
    formData.append('entity_id', String(entityId || ''));
    if (replaceUid) {
      formData.append('replace_file_uid', replaceUid);
    }

    return await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/v1/uploads', true);
      try {
        const token = localStorage.getItem('gw_admin_token');
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      } catch {
        // ignore
      }
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          setProgress(Math.min(98, Math.round((evt.loaded / evt.total) * 100)));
        }
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            setProgress(100);
            resolve(data);
          } else {
            reject(new Error(data.error || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Upload failed (${xhr.status}): unexpected server response`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during image upload'));
      xhr.send(formData);
    });
  };

  const processFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setUploading(true);
    setProgress(8);
    setErrorMsg('');
    setSuccessMsg('');
    setLastFailedFiles(null);

    try {
      const currentUid = extractUidFromUrl(value);
      const uploadedDocs = [];
      for (let i = 0; i < files.length; i++) {
        const doc = await uploadSingleViaPresigned(
          files[i],
          i === 0 && !multiple ? currentUid : null
        );
        uploadedDocs.push(doc);
      }
      setLastMeta(uploadedDocs[0]);
      if (multiple && onMultiUpload) {
        onMultiUpload(uploadedDocs.map((d) => d.url), uploadedDocs);
      } else if (onChange && uploadedDocs[0]) {
        onChange(uploadedDocs[0].url, uploadedDocs[0]);
      }
      const msg =
        uploadedDocs.length > 1
          ? `Uploaded ${uploadedDocs.length} optimized WebP images to MinIO`
          : `Uploaded & optimized (${Math.round((uploadedDocs[0].size_bytes || 0) / 1024)} KB WebP)`;
      setSuccessMsg(msg);
      notifyAction({ title: label || 'Media Upload', message: msg, category: 'uploaded' });
    } catch (err) {
      const errMsg = err.message || 'Image upload failed';
      setErrorMsg(errMsg);
      setLastFailedFiles(files);
      notifyAction({ title: 'Upload Failed', message: errMsg, category: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    const ok = await confirmAction({
      title: 'Remove Image',
      message: `Are you sure you want to remove this ${label ? label.toLowerCase() : 'image'}?`,
      confirmText: 'Remove Image',
      variant: 'danger',
      badge: 'Media Storage',
    });
    if (!ok) return;
    const uid = lastMeta?.file_uid || extractUidFromUrl(value);
    if (uid) {
      try {
        await apiRequest(`/media/${uid}`, { method: 'DELETE' });
      } catch {
        // ignore if already removed
      }
    }
    setLastMeta(null);
    setSuccessMsg('');
    setErrorMsg('');
    if (onChange) onChange('');
    notifyAction({
      title: label || 'Media Removed',
      message: 'Image removed from storage and form',
      category: 'deleted',
    });
  };

  return (
    <div className="gwe-minio-uploader">
      {label && <label className="small fw-bold d-block mb-1">{label}</label>}

      <div className="d-flex gap-1 mb-1">
        <input
          type="text"
          className="gwe-flat-input w-100"
          placeholder="Image URL or drop file below..."
          value={value || ''}
          onChange={(e) => onChange && onChange(e.target.value)}
        />
        <button
          type="button"
          className="gwe-action-btn"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          title="Select image from device"
        >
          <i className="fas fa-cloud-upload-alt me-1"></i>
          {value ? 'Replace' : 'Upload'}
        </button>
        {value && (
          <button
            type="button"
            className="gwe-action-btn text-danger"
            disabled={uploading}
            onClick={handleRemove}
            title="Remove image"
          >
            <i className="fas fa-trash-alt"></i>
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer?.files?.length) {
            processFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => !uploading && inputRef.current?.click()}
        style={{
          border: `1.5px dashed ${dragging ? '#f30f0f' : 'rgba(148,163,184,0.45)'}`,
          borderRadius: 10,
          padding: compact ? '6px 10px' : '10px 12px',
          cursor: uploading ? 'wait' : 'pointer',
          background: dragging ? 'rgba(243,15,15,0.06)' : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          transition: 'all 0.15s ease',
        }}
      >
        <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
          {value ? (
            <img
              src={value}
              alt="Preview"
              style={{
                width: compact ? 34 : 44,
                height: compact ? 34 : 44,
                objectFit: 'cover',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.3)',
                flexShrink: 0,
              }}
            />
          ) : (
            <i className="fas fa-images text-muted"></i>
          )}
          <div className="small text-truncate">
            <span className="fw-semibold">
              {uploading
                ? `Uploading & generating WebP variants (${progress}%)...`
                : 'Drag & drop JPG, PNG, or WebP (max 8 MB)'}
            </span>
            {lastMeta && (
              <span className="d-block text-muted" style={{ fontSize: 11 }}>
                MinIO: {lastMeta.width}×{lastMeta.height}px • Thumb + Medium + WebP
              </span>
            )}
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          hidden
          multiple={multiple}
          accept=".jpg,.jpeg,.png,.webp"
          onChange={(e) => {
            if (e.target.files?.length) processFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {uploading && (
        <div
          style={{
            height: 4,
            background: 'rgba(148,163,184,0.25)',
            borderRadius: 999,
            overflow: 'hidden',
            marginTop: 5,
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              background: '#f30f0f',
              transition: 'width 0.2s ease',
            }}
          />
        </div>
      )}

      {errorMsg && (
        <div className="d-flex align-items-center justify-content-between mt-1 small text-danger">
          <span>
            <i className="fas fa-exclamation-triangle me-1"></i>
            {errorMsg}
          </span>
          {lastFailedFiles && (
            <button
              type="button"
              className="gwe-action-btn py-0 px-2"
              onClick={() => processFiles(lastFailedFiles)}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {successMsg && !errorMsg && (
        <small className="d-block mt-1 text-success">
          <i className="fas fa-check-circle me-1"></i>
          {successMsg}
        </small>
      )}
    </div>
  );
}
