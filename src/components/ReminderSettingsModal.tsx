import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { diffDaysBangkok, formatDateTimeBangkok } from '../lib/dateRules';
import type { AppSettings, Instrument } from '../types/instrument';
import { BellIcon } from './Icons';
import { Modal } from './Modal';

const PRESET_DAYS = [7, 14, 30] as const;

interface ReminderSettingsModalProps {
  open: boolean;
  settings: AppSettings;
  instruments: Instrument[];
  todayIso: string;
  onClose: () => void;
  onSave: (days: number) => Promise<void>;
}

export function ReminderSettingsModal({
  open,
  settings,
  instruments,
  todayIso,
  onClose,
  onSave
}: ReminderSettingsModalProps) {
  const formId = useId();
  const [daysInput, setDaysInput] = useState(String(settings.reminder_days_before));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDaysInput(String(settings.reminder_days_before));
      setSaving(false);
      setError(null);
    }
  }, [open, settings.reminder_days_before]);

  const parsedDays = useMemo(() => {
    const trimmed = daysInput.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const num = Number(trimmed);
    if (!Number.isInteger(num) || num < 1 || num > 90) return null;
    return num;
  }, [daysInput]);

  const matchingCount = useMemo(() => {
    if (parsedDays === null) return null;
    let count = 0;
    for (const inst of instruments) {
      if (!inst.expiry_date) continue;
      const remaining = diffDaysBangkok(todayIso, inst.expiry_date);
      if (remaining > 0 && remaining <= parsedDays) {
        count += 1;
      }
    }
    return count;
  }, [instruments, todayIso, parsedDays]);

  const isUnchanged = parsedDays === settings.reminder_days_before;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (parsedDays === null) {
      setError('กรุณาระบุจำนวนวันเป็นตัวเลขจำนวนเต็มระหว่าง 1 ถึง 90 วัน');
      return;
    }

    setSaving(true);
    try {
      await onSave(parsedDays);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้ กรุณาลองใหม่');
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="ตั้งค่าแจ้งเตือนวันหมดอายุทางอีเมล"
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onClose}
            disabled={saving}
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            form={formId}
            className="btn btn--primary"
            disabled={saving || parsedDays === null || isUnchanged}
          >
            {saving ? 'กำลังบันทึก…' : 'บันทึกการตั้งค่า'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="settings-form">
        {error ? (
          <div className="alert alert--error" role="alert">
            <span>{error}</span>
          </div>
        ) : null}

        <div className="settings-summary-banner">
          <div className="settings-summary-icon" aria-hidden="true">
            <BellIcon size={20} />
          </div>
          <div>
            <div className="settings-summary-title">
              ค่ามาตรฐานปัจจุบัน: แจ้งเตือนล่วงหน้า{' '}
              <span className="tabular-nums">{settings.reminder_days_before}</span> วัน
            </div>
            <div className="field-hint">
              ใช้เป็นมาตรฐานเดียวกันกับเครื่องมือวัดทุกชิ้นในทะเบียน (ส่งเตือน 1 ครั้งต่อ 1 รอบวันหมดอายุ)
            </div>
          </div>
        </div>

        <div className="field">
          <span className="field-label">เลือกจำนวนวันแบบด่วน</span>
          <div className="preset-group" role="group" aria-label="เลือกจำนวนวันแจ้งเตือนล่วงหน้าแบบด่วน">
            {PRESET_DAYS.map((preset) => {
              const active = parsedDays === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  className={`preset-btn ${active ? 'preset-btn--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setDaysInput(String(preset));
                    if (error) setError(null);
                  }}
                >
                  <span className="preset-btn-value tabular-nums">{preset} วัน</span>
                  <span className="preset-btn-sub">
                    {preset === 7 ? 'ค่าเริ่มต้น' : preset === 14 ? '2 สัปดาห์' : '1 เดือน'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor={`${formId}-days`}>
            หรือกำหนดจำนวนวันเอง (1–90 วัน)
          </label>
          <div className="days-input-row">
            <input
              id={`${formId}-days`}
              name="reminder_days_before"
              type="number"
              inputMode="numeric"
              min={1}
              max={90}
              step={1}
              className={`input tabular-nums ${error ? 'input--error' : ''}`}
              value={daysInput}
              onChange={(e) => {
                setDaysInput(e.target.value);
                if (error) setError(null);
              }}
              aria-describedby={`${formId}-days-hint`}
            />
            <span className="days-input-unit">วันก่อนหมดอายุ</span>
          </div>
          <span id={`${formId}-days-hint`} className="field-hint">
            ป้ายสีส้ม “ใกล้หมดอายุ” บนหน้าเว็บยังคงแสดงที่ ≤ 30 วันตามเดิม
          </span>
        </div>

        {parsedDays !== null && matchingCount !== null ? (
          <div className="settings-preview-box" aria-live="polite">
            <div className="settings-preview-title">
              ตัวอย่างตามข้อมูลปัจจุบัน (เกณฑ์ล่วงหน้า{' '}
              <span className="tabular-nums">{parsedDays}</span> วัน)
            </div>
            <p className="settings-preview-text">
              ปัจจุบันมีเครื่องมือที่เหลืออายุระหว่าง{' '}
              <strong className="tabular-nums">1–{parsedDays} วัน</strong> จำนวน{' '}
              <strong className="tabular-nums">{matchingCount} รายการ</strong> —
              รายการที่ยังไม่เคยส่งเมลสำหรับวันหมดอายุรอบนี้จะถูกส่งเตือนในรอบตรวจสอบเช้าวันถัดไป
              (07:00–08:00 น.) เพียง 1 ครั้งและไม่ส่งซ้ำจนกว่าจะเปลี่ยนวันหมดอายุใหม่ค่ะ
            </p>
          </div>
        ) : null}

        {settings.updated_at ? (
          <div className="field-hint tabular-nums">
            อัปเดตการตั้งค่าล่าสุด: {formatDateTimeBangkok(settings.updated_at)}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
