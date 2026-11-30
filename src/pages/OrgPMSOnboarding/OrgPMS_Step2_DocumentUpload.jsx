// OrgPMS_Step2_DocumentUpload.jsx — Org PMS onboarding, step 2 (Design System v2)
// Route: /org-onboarding/step-2 · same UI as step 1 / PM My Profile (OrgOnboardingShell: StepList │ form in one white card).
// Data loading, validation, uploads and navigation are unchanged from the v1 page — only the presentation is v2.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bypass } from '../../testVariables';   // test switches (dev only)
import { FormField, FIELD2, ModalSection, EmptyState } from '../../components/ui';
import { C2, TONES2, FW2, SP2, UI2 } from '../../constants';
import OrgOnboardingShell from './OrgOnboardingShell';
import { Hint, UploadTile, FileRow } from './onboardingFields';

const API_BASE = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8001/api').replace(/\/api\/?$/, '');

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  sections: { minWidth: 0 },
  docs:     UI2.stack(SP2.lg),
  badges:   { ...UI2.row(SP2.lg), flexWrap: 'wrap', rowGap: SP2.sm },
  optional: { fontWeight: FW2.regular, color: C2.textMuted },
  savedIcon:{ color: C2.successStrong },
  loading:  { ...UI2.row(SP2.sm), ...UI2.center, ...UI2.empty },
};
const docLabel = req => `${req.doc_label}${req.is_required ? ' *' : ' (Optional)'}`;

// ─── Extract a clean display filename from a server file URL ──────────────────
function cleanFilename(fileUrl) {
  if (!fileUrl) return null;
  const raw = fileUrl.split('/').pop().split('?')[0];
  return raw.replace(/_[A-Za-z0-9]{6,}(\.[^.]+)$/, '$1');
}

// ─── Already-uploaded doc (read-only row + Replace) ───────────────────────────
function AlreadyUploadedZone({ requirement, fileUrl, onReplace }) {
  const filename = cleanFilename(fileUrl);
  return (
    <FormField label={docLabel(requirement)}>
      <FileRow icon="ti-file-check" title={filename || 'Already uploaded'}
        sub={filename ? 'Uploaded — click Replace to change' : 'Submitted in a previous session'}
        status={<span style={UI2.statusPill(TONES2.success)}><span style={UI2.statusDot(TONES2.success)} />Uploaded</span>}
        action={(
          <button type="button" style={UI2.btn.link} onClick={onReplace}>
            <i className="ti ti-refresh" style={UI2.btnIcon} aria-hidden="true" /> Replace
          </button>
        )} />
    </FormField>
  );
}

// ─── Upload zone for a single required/optional doc ───────────────────────────
function DocZone({ requirement, file, onFile, onRemove, error }) {
  const accept = requirement.accepted_formats
    ? requirement.accepted_formats.split(',').map(f => '.'+f.trim().toLowerCase()).join(',')
    : '.pdf,.jpg,.jpeg,.png';
  return (
    <FormField label={docLabel(requirement)}>
      {file
        ? <FileRow icon="ti-file-check" title={file.name} sub={`${(file.size/1024/1024).toFixed(2)} MB`} onRemove={onRemove} />
        : <UploadTile title={`Upload ${requirement.doc_label}`} hint={requirement.hint} accept={accept} error={!!error} onFiles={([f]) => onFile(f)} />}
      <Hint error={error} />
    </FormField>
  );
}

// ─── Multi-file zone (supporting / OTHER docs) ────────────────────────────────
// savedFiles: array of { name, url } — already on server (green check icon)
// newFiles:   array of File objects  — picked this session
function MultiDocZone({ requirement, savedFiles, newFiles, onAdd, onRemoveNew, onRemoveSaved, maxFiles = 5 }) {
  const totalCount = savedFiles.length + newFiles.length;
  const canAdd = totalCount < maxFiles;
  return (
    <FormField label={`${requirement.doc_label} (Optional)`}>
      {canAdd && (
        <UploadTile title={requirement.doc_label} hint={requirement.hint} accept=".pdf,.jpg,.jpeg,.png" multiple
          onFiles={list => onAdd(list.slice(0, maxFiles - totalCount))} />
      )}
      {totalCount > 0 && (
        <div style={FIELD2.chipList}>
          {savedFiles.map((f, i) => (
            <span key={`saved-${i}`} style={FIELD2.chip}>
              <i className="ti ti-file-check" style={S.savedIcon} aria-hidden="true" />{cleanFilename(f.url) || f.name}
              <button type="button" style={FIELD2.chipX} onClick={() => onRemoveSaved(i)} aria-label="Remove file"><i className="ti ti-x" aria-hidden="true" /></button>
            </span>
          ))}
          {newFiles.map((f, i) => (
            <span key={`new-${i}`} style={FIELD2.chip}>
              <i className="ti ti-file" aria-hidden="true" />{f.name}
              <button type="button" style={FIELD2.chipX} onClick={() => onRemoveNew(i)} aria-label="Remove file"><i className="ti ti-x" aria-hidden="true" /></button>
            </span>
          ))}
        </div>
      )}
      {totalCount >= maxFiles && <Hint>Maximum {maxFiles} files reached.</Hint>}
    </FormField>
  );
}

export default function OrgPMS_Step2_DocumentUpload() {
  const navigate = useNavigate();

  const [userName,           setUserName]           = useState('');
  const [requirements,       setRequirements]       = useState([]);
  const [loadingDocs,        setLoadingDocs]        = useState(true);
  // New files picked this session — keyed by doc_type_code
  const [files,              setFiles]              = useState({});
  // Map of doc_type_code → file_url for named docs already on the server
  const [uploadedCodes,      setUploadedCodes]      = useState(new Map());
  // Already-saved OTHER/supporting docs from server — array of { name, url, id }
  const [savedSupportingFiles, setSavedSupportingFiles] = useState([]);
  // New supporting files picked this session — array of File objects
  const [newSupportingFiles, setNewSupportingFiles] = useState([]);
  const [saving,             setSaving]             = useState(false);
  const [errors,             setErrors]             = useState({});

  useEffect(() => {
    const token   = localStorage.getItem('access_token');
    const country = localStorage.getItem('org_pms_country') || 'US';
    const orgId   = localStorage.getItem('org_pms_id');
    if (!token) return;

    fetch(`${API_BASE}/api/auth/me/`, { headers:{ Authorization:'Bearer '+token } })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUserName(((data.first_name||'')+' '+(data.last_name||'')).trim()||data.email||'User'); })
      .catch(() => {});

    const reqFetch = fetch(
      `${API_BASE}/api/admin/document-requirements/?persona_type=ORG_PMS&country=${country}&active=true`,
      { headers: { Authorization:'Bearer '+token } }
    ).then(r => r.json()).then(data => Array.isArray(data) ? data : []);

    const docFetch = orgId
      ? fetch(`${API_BASE}/api/admin/org-pms/${orgId}/documents/`, {
          headers: { Authorization:'Bearer '+token },
        })
          .then(r => r.ok ? r.json() : [])
          .then(data => Array.isArray(data) ? data : (data.results || []))
          .catch(() => [])
      : Promise.resolve([]);

    Promise.all([reqFetch, docFetch])
      .then(([reqs, existingDocs]) => {
        setRequirements(reqs);

        // Named docs (REG_CERT, TAX_ID, etc.) → Map for AlreadyUploadedZone
        const docMap = new Map(
          existingDocs
            .filter(d => d.doc_type !== 'OTHER')
            .map(d => [d.doc_type, d.file_url || ''])
        );
        setUploadedCodes(docMap);

        // OTHER/supporting docs → array of { name, url, id } for green chips
        const otherDocs = existingDocs
          .filter(d => d.doc_type === 'OTHER')
          .map(d => ({
            id:   d.id,
            url:  d.file_url || '',
            name: cleanFilename(d.file_url) || 'Supporting document',
          }));
        setSavedSupportingFiles(otherDocs);

        setLoadingDocs(false);
      })
      .catch(() => setLoadingDocs(false));
  }, []);

  const requiredDocs = requirements.filter(r => r.is_required && r.doc_type_code !== 'OTHER');
  const optionalDocs = requirements.filter(r => !r.is_required || r.doc_type_code === 'OTHER');

  const isDocSatisfied = (code) => uploadedCodes.has(code) || !!files[code];

  const handleContinue = async () => {
    if (bypass('BYPASS_ORG_STEP_2_DOCUMENTS')) { navigate('/org-onboarding/step-3'); return; }
    const e = {};
    requiredDocs.forEach(req => {
      if (!isDocSatisfied(req.doc_type_code)) {
        e[req.doc_type_code] = `${req.doc_label} is required`;
      }
    });
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);

    try {
      const token = localStorage.getItem('access_token');
      const orgId = localStorage.getItem('org_pms_id');

      const uploadDoc = async (docTypeCode, file) => {
        const fd = new FormData();
        fd.append('org_pms_account', orgId);
        fd.append('doc_type', docTypeCode);
        fd.append('file', file);
        return fetch(`${API_BASE}/api/admin/org-pms/${orgId}/documents/`, {
          method: 'POST',
          headers: { Authorization:'Bearer '+token },
          body: fd,
        });
      };

      // Only upload new files — skip already-uploaded named docs and saved supporting docs
      const uploads = [
        ...requiredDocs
          .filter(req => !!files[req.doc_type_code])
          .map(req => uploadDoc(req.doc_type_code, files[req.doc_type_code])),
        ...optionalDocs
          .filter(req => req.doc_type_code !== 'OTHER' && !!files[req.doc_type_code])
          .map(req => uploadDoc(req.doc_type_code, files[req.doc_type_code])),
        // Only new supporting files — not savedSupportingFiles (already on server)
        ...newSupportingFiles.map(f => uploadDoc('OTHER', f)),
      ];

      if (uploads.length > 0) {
        const results   = await Promise.all(uploads);
        const anyFailed = results.some(r => !r.ok);
        if (anyFailed) {
          setErrors({ api:'One or more documents failed to upload. Please try again.' });
          setSaving(false);
          return;
        }
      }

      navigate('/org-onboarding/step-3');
    } catch {
      setErrors({ api:'Connection error. Please check your connection.' });
      setSaving(false);
    }
  };

  return (
    <OrgOnboardingShell current={2} userName={userName}
      note="Upload the required documents to verify your organization. All documents are stored securely and reviewed within 24 hours.">
      <div style={UI2.stepForm.card}>
        <div>
          <h2 style={UI2.stepForm.title}>Document Upload</h2>
          <p style={UI2.stepForm.sub}>
            {loadingDocs ? 'Loading requirements…' : `${requiredDocs.length} required document${requiredDocs.length !== 1 ? 's' : ''} for your country`}
          </p>
        </div>

        {errors.api && (
          <div style={UI2.errorBanner} role="alert">
            <i className="ti ti-alert-circle" aria-hidden="true" /><span>{errors.api}</span>
          </div>
        )}

        {/* progress — standard v2 status text (icon + word, no boxes) */}
        {!loadingDocs && requiredDocs.length > 0 && (
          <div style={S.badges}>
            {requiredDocs.map(req => {
              const satisfied = isDocSatisfied(req.doc_type_code);
              return (
                <span key={req.doc_type_code} style={UI2.statusPill(satisfied ? TONES2.success : TONES2.neutral)}>
                  <i className={`ti ${satisfied ? 'ti-circle-check' : 'ti-circle'}`} aria-hidden="true" />{req.doc_label}
                </span>
              );
            })}
          </div>
        )}

        <div style={S.sections}>
          {/* ── Required Documents ── */}
          {loadingDocs ? (
            <div style={S.loading}><i className="ti ti-loader-2 un2-spin" aria-hidden="true" /> Loading document requirements…</div>
          ) : requiredDocs.length === 0 ? (
            <EmptyState icon="ti-circle-check" text="No required documents for your country. Click Continue to proceed." />
          ) : (
            <ModalSection icon="ti-file-certificate" title="Required Documents">
              <div style={S.docs}>
                {requiredDocs.map(req => {
                  if (uploadedCodes.has(req.doc_type_code) && !files[req.doc_type_code]) {
                    return (
                      <AlreadyUploadedZone
                        key={req.doc_type_code}
                        requirement={req}
                        fileUrl={uploadedCodes.get(req.doc_type_code)}
                        onReplace={() => {
                          setUploadedCodes(prev => {
                            const next = new Map(prev);
                            next.delete(req.doc_type_code);
                            return next;
                          });
                        }}
                      />
                    );
                  }
                  return (
                    <DocZone key={req.doc_type_code} requirement={req}
                      file={files[req.doc_type_code] || null}
                      onFile={f => { setFiles(p => ({ ...p, [req.doc_type_code]: f })); setErrors(p => ({ ...p, [req.doc_type_code]: '' })); }}
                      onRemove={() => setFiles(p => { const n = { ...p }; delete n[req.doc_type_code]; return n; })}
                      error={errors[req.doc_type_code]}
                    />
                  );
                })}
              </div>
            </ModalSection>
          )}

          {/* ── Supporting / OTHER docs ── */}
          {!loadingDocs && optionalDocs.length > 0 && (
            <ModalSection icon="ti-files" title={<>Supporting Documents <span style={S.optional}>(Optional)</span></>}
              hint="Additional supporting files for verification.">
              <MultiDocZone
                requirement={optionalDocs[0]}
                savedFiles={savedSupportingFiles}
                newFiles={newSupportingFiles}
                onAdd={f => setNewSupportingFiles(p => [...p, ...f].slice(0, 5 - savedSupportingFiles.length))}
                onRemoveNew={i => setNewSupportingFiles(p => p.filter((_,idx) => idx !== i))}
                onRemoveSaved={i => setSavedSupportingFiles(p => p.filter((_,idx) => idx !== i))}
                maxFiles={5}
              />
            </ModalSection>
          )}
        </div>

        <div style={UI2.stepForm.note(TONES2.primary)}>
          <i className="ti ti-shield-check" style={UI2.stepForm.noteIcon} aria-hidden="true" />
          <span>Documents are encrypted and stored securely. They will be reviewed by our compliance team within 24 hours. You can continue setting up your account while verification is in progress.</span>
        </div>

        {/* ── Footer ── */}
        <div style={UI2.stepForm.foot}>
          <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={() => navigate('/org-onboarding/step-1')}>
            <i className="ti ti-arrow-left" style={UI2.btnIcon} aria-hidden="true" /> Back
          </button>
          <div style={UI2.stepForm.footActs}>
            <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(saving ? UI2.btnOff : {}) }} onClick={handleContinue} disabled={saving}>
              {saving
                ? <><i className="ti ti-loader-2 un2-spin" style={UI2.btnIcon} aria-hidden="true" />Uploading…</>
                : <>Continue <i className="ti ti-arrow-right" style={UI2.btnIcon} aria-hidden="true" /></>}
            </button>
          </div>
        </div>
      </div>
    </OrgOnboardingShell>
  );
}
