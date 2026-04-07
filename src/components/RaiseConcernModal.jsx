import { useState } from 'react';
import { useAppContext } from '../hooks/useAppContext';
import { X, Shield, Info } from 'lucide-react';
import { toast } from 'sonner';

const RaiseConcernModal = ({ onClose }) => {
  const { submitConcern, userRole } = useAppContext();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    category: '',
    title: '',
    description: '',
    isAnonymous: false,
    againstHr: false
  });

  const categories = [
    'Team Issues',
    'Harassment',
    'Policy Violation',
    'Work Environment',
    'Compensation',
    'Other'
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return; 

    setLoading(true);
    try {
      const res = await submitConcern(formData);
      if (res.success) {
        toast.success("Concern raised successfully");
        onClose();
      } else {
        toast.error(res.error || "Failed to submit concern");
      }
    } catch (error) {
      toast.error(error.message || 'Failed to submit concern');
    } finally {
      setLoading(false);
    }
  };

  const isHrRole = String(userRole || "").toLowerCase().includes("hr");

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
              <Shield size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800 uppercase tracking-tight">Raise a Concern</h2>
              <p className="text-xs text-slate-500 font-medium tracking-wide uppercase opacity-70">Confidential Submission Portal</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white rounded-xl transition-all text-slate-400 hover:text-slate-600 border border-transparent hover:border-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
          {/* Category */}
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Category</label>
            <select
              required
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
            >
              <option value="">Select a category</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Issue Title</label>
            <input
              required
              type="text"
              maxLength={100}
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 placeholder:text-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none"
              placeholder="Brief summary of the concern"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Detailed Description</label>
            <textarea
              required
              maxLength={2000}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 placeholder:text-slate-300 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none min-h-[150px] resize-none"
              placeholder="Please provide as much context as possible..."
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div 
              className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${formData.isAnonymous ? 'bg-blue-50 border-blue-100' : 'bg-slate-50 border-slate-100 hover:border-slate-200'}`}
              onClick={() => setFormData({ ...formData, isAnonymous: !formData.isAnonymous })}
            >
              <input
                type="checkbox"
                checked={formData.isAnonymous}
                onChange={() => {}} // handled by parent div
                className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="text-sm font-bold text-slate-700 leading-tight">Submit Anonymously</p>
                <p className="text-[10px] text-slate-500 font-medium mt-1">Identity masked from reviewers</p>
              </div>
            </div>

            {!isHrRole && (
              <div 
                className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${formData.againstHr ? 'bg-rose-50 border-rose-100' : 'bg-slate-50 border-slate-100 hover:border-slate-200'}`}
                onClick={() => setFormData({ ...formData, againstHr: !formData.againstHr })}
              >
                <input
                  type="checkbox"
                  checked={formData.againstHr}
                  onChange={() => {}} // handled by parent div
                  className="mt-1 rounded border-gray-300 text-rose-600 focus:ring-rose-500"
                />
                <div>
                  <p className="text-sm font-bold text-slate-700 leading-tight">Escalate Against HR</p>
                  <p className="text-[10px] text-slate-500 font-medium mt-1">Routes directly to Administration</p>
                </div>
              </div>
            )}
          </div>

          <div className="bg-amber-50 rounded-xl p-4 flex items-start gap-3 border border-amber-100">
             <Info className="text-amber-500 shrink-0 mt-0.5" size={16} />
             <p className="text-[11px] text-amber-800 font-medium leading-relaxed">
               <strong>Safety Note:</strong> Your privacy is our priority. If "Against HR" is enabled, this concern bypasses the HR dashboard and is routed directly to Company Admins.
             </p>
          </div>
        </form>

        {/* Footer */}
        <div className="p-6 border-t border-gray-100 bg-slate-50/50 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl text-sm font-bold text-slate-500 hover:bg-white hover:text-slate-700 transition-all border border-transparent hover:border-gray-200"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-8 py-2.5 bg-[#0F4184] hover:bg-[#0b3166] text-white rounded-xl text-sm font-bold shadow-lg shadow-blue-900/20 disabled:opacity-50 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
          >
            {loading ? 'Submitting...' : 'Submit Concern'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RaiseConcernModal;
