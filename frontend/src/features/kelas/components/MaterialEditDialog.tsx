/**
 * MaterialEditDialog — edit judul/deskripsi materi (PUT /api/materials/:id).
 * Berkas itu sendiri tidak dapat diganti di endpoint ini (kontrak backend).
 */

import { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import type { Material } from '../../../types/kelas';

export interface MaterialEditDialogProps {
  open: boolean;
  material: Material | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: { title: string; description?: string | null }) => void | Promise<void>;
}

export function MaterialEditDialog({ open, material, saving, onClose, onSubmit }: MaterialEditDialogProps) {
  const [title, setTitle] = useState(material?.title ?? '');
  const [description, setDescription] = useState(material?.description ?? '');
  const [error, setError] = useState<string | null>(null);

  // Reset saat materi berubah / dialog dibuka.
  const [lastId, setLastId] = useState(material?.id);
  if (material?.id !== lastId) {
    setLastId(material?.id);
    setTitle(material?.title ?? '');
    setDescription(material?.description ?? '');
    setError(null);
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Judul materi wajib diisi.');
      return;
    }
    if (title.trim().length > 150) {
      setError('Judul materi maksimal 150 karakter.');
      return;
    }
    setError(null);
    await onSubmit({ title: title.trim(), description: description.trim() || null });
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Materi" dismissable={!saving} className="max-w-lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Judul Materi"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={150}
          disabled={saving}
          error={error ?? undefined}
        />
        <div>
          <label htmlFor="edit-material-desc" className="font-label-md text-label-md text-on-surface-variant block mb-1.5">Deskripsi Materi</label>
          <textarea
            id="edit-material-desc"
            value={description ?? ''}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            disabled={saving}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary disabled:opacity-50"
          />
        </div>
        {material && (
          <p className="text-xs text-on-surface-variant">
            Berkas: <span className="font-mono">{material.file.original_name}</span> (tidak dapat diganti di sini)
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="text" onClick={onClose} disabled={saving} type="button">Batal</Button>
          <Button type="submit" loading={saving}>Simpan Perubahan</Button>
        </div>
      </form>
    </Modal>
  );
}
