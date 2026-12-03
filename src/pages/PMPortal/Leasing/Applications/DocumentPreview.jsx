// src/pages/PMPortal/Leasing/Applications/DocumentPreview.jsx
//
// Preview of one applicant document. The file is fetched only through the
// existing authenticated download endpoint (apiDownloadDocument — the server
// checks the caller may see that application); no storage path is ever used
// or shown. PDFs and images (the types Application Intake accepts) preview
// inline; anything else offers a download of the same authorised file.

import React, { useEffect, useState } from 'react';
import { Modal } from '../../../../components/ui';
import { C2, R2, SP2, T2, UI2 } from '../../../../constants';
import { apiDownloadDocument } from '../../../ApplicationIntake/applicationIntakeApi';

const S = {
  box:  { display: 'flex', justifyContent: 'center', background: C2.surfaceMuted, borderRadius: R2.md, overflow: 'hidden', minHeight: 200 },
  img:  { maxWidth: '100%', height: 'auto', display: 'block' },
  pdf:  { width: '100%', height: '70vh', border: 'none' },
  note: { ...T2.label, padding: SP2.lg },
  dl:   { ...UI2.btn.soft, ...UI2.btnSm },
};

const kindOf = (blobType, fileName) => {
  const t = (blobType || '').toLowerCase();
  const n = (fileName || '').toLowerCase();
  if (t === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (t.startsWith('image/') || /\.(png|jpe?g)$/.test(n)) return 'image';
  return 'other';
};

export default function DocumentPreview({ applicationId, applicantId, document: doc, onClose }) {
  const [state, setState] = useState({ url: null, kind: null, error: null });

  useEffect(() => {
    let alive = true;
    let url = null;
    apiDownloadDocument(applicationId, applicantId, doc.id)
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (alive) setState({ url, kind: kindOf(blob.type, doc.fileName), error: null });
      })
      .catch((e) => { if (alive) setState({ url: null, kind: null, error: e.status === 404 ? 'This document is not available to you.' : e.message }); });
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [applicationId, applicantId, doc.id, doc.fileName]);

  return (
    <Modal
      media={false}
      onClose={onClose}
      icon="ti-file-text"
      title={doc.label || doc.documentTypeLabel || doc.documentType}
      subtitle={doc.fileName}
      size="lg"
      footer={state.url ? <a href={state.url} download={doc.fileName} style={S.dl}><i className="ti ti-download" aria-hidden="true" /> Download</a> : null}
    >
      <div style={S.box}>
        {state.error && <p role="alert" style={S.note}>{state.error}</p>}
        {!state.error && !state.url && <p style={S.note}>Loading document…</p>}
        {state.kind === 'image' && <img src={state.url} alt={doc.fileName} style={S.img} />}
        {state.kind === 'pdf' && <iframe src={state.url} title={doc.fileName} style={S.pdf} />}
        {state.kind === 'other' && <p style={S.note}>This file type can’t be previewed. Use Download to open it.</p>}
      </div>
    </Modal>
  );
}
