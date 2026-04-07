import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, X, Loader2, Plus, Minus, ArrowRight, AlertCircle, Info } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "../../hooks/useAppContext";
import { assignEmployeesToProject } from "../../api/projectStaffApi";

const AssignStaffDropdown = ({ project, token, onConfirm, onClose }) => {
    const { employees: allEmployees } = useAppContext();
    const [unassigned, setUnassigned] = useState([]);
    const [selected, setSelected] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    // Initialize unassigned pool
    useEffect(() => {
        if (allEmployees && project) {
            const assignedIds = (project.modules || []).map(m => m.assignedToId);
            const filtered = allEmployees
                .filter(emp => {
                    const empData = emp.employeeData || emp;
                    return !assignedIds.includes(emp.uid) && 
                           emp.isDeleted !== true && 
                           empData.status !== "Assigned";
                })
                .map(emp => {
                    const empData = emp.employeeData || emp;
                    return {
                        uid: emp.uid,
                        name: empData.name || `${empData.firstName || ""} ${empData.lastName || ""}`.trim(),
                        employeeId: emp.employeeId || empData.employeeId || "N/A",
                        department: empData.department || "General",
                        designation: empData.designation || "Staff",
                        employeeType: empData.employeeType || "Full-time"
                    };
                });
            setUnassigned(filtered);
        }
    }, [allEmployees, project]);

    const addToSelected = (emp) => {
        setUnassigned(prev => prev.filter(e => e.uid !== emp.uid));
        setSelected(prev => [...prev, emp]);
    };

    const removeFromSelected = (emp) => {
        setSelected(prev => prev.filter(e => e.uid !== emp.uid));
        setUnassigned(prev => [...prev, emp]);
    };

    const handleConfirm = async () => {
        if (selected.length === 0) return;
        setSubmitting(true);
        try {
            await assignEmployeesToProject(project.id, selected, token);
            toast.success(`${selected.length} staff member(s) assigned successfully!`);
            onConfirm(); // Trigger parent refresh
            onClose();   // Collapse dropdown
        } catch (err) {
            toast.error(err.message || "Failed to assign staff");
        } finally {
            setSubmitting(false);
        }
    };

    const filteredUnassigned = unassigned.filter(emp => 
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        emp.employeeId.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden bg-slate-50 border-b border-gray-100"
        >
            <div className="p-6 max-w-7xl mx-auto space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-white rounded-xl shadow-sm border border-slate-100">
                            <Users size={20} className="text-primary" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight">Project Staffing Dashboard</h3>
                            <p className="text-[11px] text-slate-500 font-medium">Batch assign available personnel to project modules.</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-200 text-slate-400 transition-all"><X size={18} /></button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    {/* LEFT TABLE: UNASSIGNED EMPLOYEES */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[400px]">
                        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 shrink-0">
                            <div className="flex items-center gap-2">
                                <Info size={16} className="text-blue-500" />
                                <div>
                                    <h4 className="text-[12px] font-black text-slate-800 uppercase tracking-wider">Unassigned Personnel</h4>
                                    <p className="text-[10px] text-slate-500 font-medium">Pool of available staff</p>
                                </div>
                            </div>
                            <input 
                                type="text"
                                placeholder="Search by name or ID..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all w-full sm:w-48 font-medium"
                            />
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-400 uppercase font-black tracking-widest text-[10px] sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="px-5 py-3 border-b border-slate-100">Employee</th>
                                        <th className="px-5 py-3 border-b border-slate-100">Dept & Role</th>
                                        <th className="px-5 py-3 border-b border-slate-100 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredUnassigned.length > 0 ? filteredUnassigned.map(emp => (
                                        <tr key={emp.uid} className="hover:bg-blue-50/50 transition-colors group">
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0">
                                                        {emp.name.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-slate-900 group-hover:text-blue-700 transition-colors">{emp.name}</div>
                                                        <div className="text-[10px] text-slate-500 mt-0.5">{emp.employeeId} • {emp.employeeType}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex flex-col gap-1 items-start">
                                                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-600 rounded text-[9px] font-bold uppercase tracking-wider">{emp.department}</span>
                                                    <span className="text-slate-500 font-medium text-[11px]">{emp.designation}</span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <button 
                                                    onClick={() => addToSelected(emp)}
                                                    className="w-7 h-7 inline-flex items-center justify-center bg-slate-100 text-blue-600 hover:bg-blue-500 hover:text-white rounded-lg transition-all shadow-sm"
                                                    title="Assign Staff"
                                                >
                                                    <Plus size={14} strokeWidth={3} />
                                                </button>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="3" className="px-5 py-12 text-center text-slate-400">
                                                <Users size={32} className="mx-auto text-slate-300 mb-3" />
                                                <p className="font-medium">No available staff found</p>
                                                <p className="text-[10px] mt-1">Try adjusting your search</p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* RIGHT TABLE: SELECTED EMPLOYEES */}
                    <div className="bg-white rounded-2xl shadow-sm flex flex-col h-[400px] border border-slate-200">
                        <div className="px-5 py-4 border-b border-indigo-100 flex items-center justify-between text-indigo-900 shrink-0 bg-indigo-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-1.5 bg-indigo-100 rounded-lg">
                                    <Users size={16} className="text-indigo-600" />
                                </div>
                                <div>
                                    <h4 className="text-[12px] font-black uppercase tracking-wider text-indigo-800">Selected Candidates</h4>
                                    <p className="text-[10px] text-indigo-500/80 font-bold">To be assigned to project</p>
                                </div>
                            </div>
                            <div className="px-3 py-1 bg-white border border-indigo-200 text-indigo-600 font-black rounded-lg text-sm shadow-sm">
                                {selected.length}
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/30">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-white text-indigo-400/80 uppercase font-black tracking-widest text-[10px] sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="px-5 py-3 border-b border-indigo-50">Assigned Staff</th>
                                        <th className="px-5 py-3 border-b border-indigo-50">Role</th>
                                        <th className="px-5 py-3 border-b border-indigo-50 text-right">Remove</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-indigo-50">
                                    {selected.length > 0 ? selected.map(emp => (
                                        <tr key={emp.uid} className="hover:bg-indigo-50/50 transition-colors group bg-white">
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-indigo-100/50">
                                                        {emp.name.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-slate-800 tracking-wide group-hover:text-indigo-700 transition-colors">{emp.name}</div>
                                                        <div className="text-[10px] text-slate-400 mt-0.5 font-medium">{emp.employeeId}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex flex-col gap-1 items-start">
                                                    <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded text-[9px] font-black uppercase tracking-wider">{emp.department}</span>
                                                    <span className="text-slate-500 font-medium text-[11px]">{emp.designation}</span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <button 
                                                    onClick={() => removeFromSelected(emp)}
                                                    className="w-7 h-7 inline-flex items-center justify-center bg-white border border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 rounded-lg transition-all shadow-sm"
                                                    title="Remove Candidate"
                                                >
                                                    <X size={14} strokeWidth={3} />
                                                </button>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="3" className="px-5 py-16 text-center bg-white">
                                                <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center mx-auto mb-4 border border-indigo-100/50 shadow-sm">
                                                    <Users size={24} className="text-indigo-300" />
                                                </div>
                                                <p className="text-indigo-900 font-black tracking-wide text-sm">No staff selected yet</p>
                                                <p className="text-indigo-500/80 font-medium text-[11px] mt-1.5 max-w-[200px] mx-auto leading-relaxed">
                                                    Filter the pool on the left and click the <strong className="text-indigo-600 font-black px-1 py-0.5 bg-indigo-50 rounded mx-0.5">+</strong> button to draft staff members to this project.
                                                </p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                    {/* CONFIRMATION BUTTON */}
                    <div className="flex justify-end pt-2">
                        <button
                            disabled={selected.length === 0 || submitting}
                            onClick={handleConfirm}
                            className={`px-8 py-3 rounded-2xl text-sm font-black shadow-xl transition-all flex items-center gap-3 ${
                                selected.length > 0 && !submitting
                                ? "bg-slate-900 text-white hover:bg-black hover:shadow-slate-200 hover:-translate-y-1 active:translate-y-0"
                                : "bg-slate-100 text-slate-400 cursor-not-allowed"
                            }`}
                        >
                            {submitting ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <>
                                    Assign Selected Personnel
                                    <ArrowRight size={16} />
                                </>
                            )}
                        </button>
                    </div>
            </div>
        </motion.div>
    );
};

export default AssignStaffDropdown;
