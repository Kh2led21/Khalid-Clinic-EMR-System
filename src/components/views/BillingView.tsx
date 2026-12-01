import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus, Printer } from 'lucide-react';
import { hasSectionAccess } from '../../i18n.ts';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, Invoice, Language, Patient } from '../../types.ts';
import { Modal, SectionHeader, StatusTag } from '../UiPrimitives.tsx';

export function BillingView({ user, lang }: { user: AuthUser; lang: Language }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'card' | 'cash' | 'insurance' | 'transfer'>('card');

  const [form, setForm] = useState({
    patient_id: '',
    service_description: 'كشف استشاري عيادة',
    subtotal: '300',
    discount: '0',
    paid_amount: '300',
    payment_method: 'card',
  });

  const load = useCallback(async () => {
    const reqs: Promise<any>[] = [apiFetch('/api/invoices')];
    if (user.role !== 'patient') reqs.push(apiFetch('/api/patients'));
    const [iRes, pRes] = await Promise.all(reqs);
    setInvoices(iRes.invoices || []);
    if (pRes) {
      setPatients(pRes.patients || []);
      setForm((f) => ({ ...f, patient_id: f.patient_id || String(pRes.patients?.[0]?.id || '') }));
    }
  }, [user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: Number(form.patient_id),
        service_description: form.service_description,
        subtotal: Number(form.subtotal),
        discount: Number(form.discount),
        paid_amount: Number(form.paid_amount),
        payment_method: form.payment_method,
      }),
    });
    setCreateOpen(false);
    await load();
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    await apiFetch(`/api/invoices/${payInvoice.id}/pay`, {
      method: 'PATCH',
      body: JSON.stringify({ amount: Number(payAmount), payment_method: payMethod }),
    });
    setPayInvoice(null);
    await load();
  };

  const totalBilled = invoices.reduce((s, i) => s + i.total_amount, 0);
  const totalCollected = invoices.reduce((s, i) => s + i.paid_amount, 0);

  return (
    <div className="space-y-5">
      <SectionHeader
        title={lang === 'ar' ? 'الفواتير والمدفوعات' : 'Billing & Invoices'}
        subtitle={lang === 'ar' ? 'إصدار الفواتير، تحصيل المدفوعات، ومتابعة الأرصدة المستحقة' : 'Issue invoices, collect payments, and track clinic receivables'}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة' : 'Print'}</span>
            </button>
            {user.role !== 'patient' && hasSectionAccess(user, 'billing') && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إصدار فاتورة' : 'New Invoice'}</span>
              </button>
            )}
          </div>
        }
      />

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-slate-500">{lang === 'ar' ? 'إجمالي الفواتير' : 'Total Billed'}</div>
          <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
            {totalBilled.toLocaleString('en-US')} SAR
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-slate-500">{lang === 'ar' ? 'المحصل الفعلي' : 'Collected'}</div>
          <div className="text-xl font-bold font-mono-num text-emerald-700 mt-1">
            {totalCollected.toLocaleString('en-US')} SAR
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-slate-500">{lang === 'ar' ? 'المتبقي للتحصيل' : 'Outstanding'}</div>
          <div className="text-xl font-bold font-mono-num text-rose-700 mt-1">
            {(totalBilled - totalCollected).toLocaleString('en-US')} SAR
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-container">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'رقم الفاتورة' : 'Invoice #'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'البيان' : 'Description'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المدفوع' : 'Paid'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                {user.role !== 'patient' && hasSectionAccess(user, 'billing') && (
                  <th className="py-3 px-4 text-end no-print">{lang === 'ar' ? 'تحصيل' : 'Collect'}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3 px-4 font-mono-num font-semibold text-slate-900">{inv.invoice_number}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {lang === 'ar' ? inv.patient_name_ar : inv.patient_name_en}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{inv.service_description}</td>
                  <td className="py-3 px-4 font-mono-num font-semibold">{inv.total_amount} SAR</td>
                  <td className="py-3 px-4 font-mono-num text-emerald-700">{inv.paid_amount} SAR</td>
                  <td className="py-3 px-4"><StatusTag status={inv.status} lang={lang} /></td>
                  {user.role !== 'patient' && hasSectionAccess(user, 'billing') && (
                    <td className="py-3 px-4 text-end no-print">
                      {inv.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayInvoice(inv);
                            setPayAmount(String(inv.total_amount - inv.paid_amount));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-50 hover:bg-teal-100 text-teal-800 font-medium"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'سداد' : 'Pay'}</span>
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Invoice Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={lang === 'ar' ? 'إصدار فاتورة جديدة' : 'Issue New Invoice'}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'المريض *' : 'Patient *'}</label>
            <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.mrn} · {lang === 'ar' ? p.full_name_ar : p.full_name_en}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'وصف الخدمة *' : 'Service Description *'}</label>
            <input required value={form.service_description} onChange={(e) => setForm({ ...form, service_description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المبلغ (ر.س)' : 'Subtotal'}</label>
              <input type="number" required value={form.subtotal} onChange={(e) => setForm({ ...form, subtotal: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'الخصم' : 'Discount'}</label>
              <input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block font-medium mb-1">{lang === 'ar' ? 'المدفوع الآن' : 'Paid Now'}</label>
              <input type="number" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'إصدار الفاتورة' : 'Issue Invoice'}</button>
          </div>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal open={Boolean(payInvoice)} onClose={() => setPayInvoice(null)} title={lang === 'ar' ? 'تحصيل دفعة فاتورة' : 'Collect Invoice Payment'}>
        <form onSubmit={handlePay} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'المبلغ المحصل (ر.س)' : 'Payment Amount (SAR)'}</label>
            <input type="number" required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num" />
          </div>
          <div>
            <label className="block font-medium mb-1">{lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} className="w-full px-3 py-2 border border-slate-200 rounded-lg">
              <option value="card">{lang === 'ar' ? 'بطاقة مدى / ائتمان' : 'Card / Mada'}</option>
              <option value="cash">{lang === 'ar' ? 'نقدي' : 'Cash'}</option>
              <option value="insurance">{lang === 'ar' ? 'تأمين طبي' : 'Insurance'}</option>
              <option value="transfer">{lang === 'ar' ? 'تحويل بنكي' : 'Bank Transfer'}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayInvoice(null)} className="px-4 py-2 border border-slate-200 rounded-lg">{lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 bg-teal-700 text-white rounded-lg font-medium">{lang === 'ar' ? 'تأكيد السداد' : 'Record Payment'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
