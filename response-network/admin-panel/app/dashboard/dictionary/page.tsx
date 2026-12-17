"use client";

import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Save, X, BookOpen, Database, AlignLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import adminApi, { type GlobalIndexMapping, type GlobalFieldMapping } from "@/lib/services/admin-api";
import { useToast } from "@/hooks/use-toast";

export default function DictionaryPage() {
    const { toast } = useToast();
    const [indices, setIndices] = useState<GlobalIndexMapping[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIndex, setSelectedIndex] = useState<GlobalIndexMapping | null>(null);

    // Form states for new Index
    const [newIndexRaw, setNewIndexRaw] = useState("");
    const [newIndexDisplay, setNewIndexDisplay] = useState("");
    
    // Form states for new Field
    const [newFieldRaw, setNewFieldRaw] = useState("");
    const [newFieldDisplay, setNewFieldDisplay] = useState("");

    const fetchIndices = async () => {
        try {
            setLoading(true);
            const data = await adminApi.globalMappingsService.getIndexMappings();
            setIndices(data);
            if (selectedIndex) {
                const updatedSelected = data.find(i => i.id === selectedIndex.id);
                setSelectedIndex(updatedSelected || null);
            }
        } catch (error) {
            toast({ title: "خطا در دریافت اطلاعات", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchIndices();
    }, []);

    const handleCreateIndex = async () => {
        if (!newIndexRaw || !newIndexDisplay) return;
        try {
            await adminApi.globalMappingsService.createIndexMapping({
                raw_index: newIndexRaw,
                display_name: newIndexDisplay
            });
            setNewIndexRaw("");
            setNewIndexDisplay("");
            fetchIndices();
            toast({ title: "ایندکس جدید اضافه شد", variant: "success" });
        } catch (error: any) {
            toast({ title: "خطا در ثبت ایندکس", description: error.response?.data?.detail || "خطای ناشناخته", variant: "destructive" });
        }
    };

    const handleDeleteIndex = async (id: string) => {
        if (!window.confirm("آیا از حذف این ایندکس و تمام فیلدهای آن مطمئن هستید؟")) return;
        try {
            await adminApi.globalMappingsService.deleteIndexMapping(id);
            if (selectedIndex?.id === id) setSelectedIndex(null);
            fetchIndices();
            toast({ title: "ایندکس حذف شد", variant: "success" });
        } catch (error) {
            toast({ title: "خطا در حذف ایندکس", variant: "destructive" });
        }
    };

    const handleCreateField = async () => {
        if (!selectedIndex || !newFieldRaw || !newFieldDisplay) return;
        try {
            await adminApi.globalMappingsService.addFieldMapping(selectedIndex.id, {
                raw_field: newFieldRaw,
                display_name: newFieldDisplay
            });
            setNewFieldRaw("");
            setNewFieldDisplay("");
            fetchIndices();
            toast({ title: "فیلد جدید اضافه شد", variant: "success" });
        } catch (error: any) {
            toast({ title: "خطا در ثبت فیلد", description: error.response?.data?.detail || "خطای ناشناخته", variant: "destructive" });
        }
    };

    const handleDeleteField = async (id: string) => {
        if (!window.confirm("حذف شود؟")) return;
        try {
            await adminApi.globalMappingsService.deleteFieldMapping(id);
            fetchIndices();
            toast({ title: "فیلد حذف شد", variant: "success" });
        } catch (error) {
            toast({ title: "خطا در حذف فیلد", variant: "destructive" });
        }
    };

    return (
        <div className="container mx-auto p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100">
                        <BookOpen className="h-8 w-8 text-blue-600" />
                        دیکشنری متمرکز داده‌ها
                    </h1>
                    <p className="text-muted-foreground mt-2">
                        مدیریت نام‌های نمایشی سراسری برای ایندکس‌ها و فیلدها در سیستم
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Indices Column */}
                <div className="lg:col-span-4 space-y-4">
                    <Card className="border-t-4 border-t-blue-500 shadow-sm">
                        <CardHeader className="bg-slate-50 dark:bg-slate-900/50 pb-4">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <Database className="h-5 w-5 text-blue-500" />
                                پایگاه‌های داده (ایندکس‌ها)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-950">
                                <Input 
                                    placeholder="نام اصلی (مثلاً f100)" 
                                    value={newIndexRaw}
                                    onChange={(e) => setNewIndexRaw(e.target.value)}
                                    className="font-mono text-left" dir="ltr"
                                />
                                <Input 
                                    placeholder="نام نمایشی (مثلاً پایگاه پرسنلی)" 
                                    value={newIndexDisplay}
                                    onChange={(e) => setNewIndexDisplay(e.target.value)}
                                />
                                <Button className="w-full" onClick={handleCreateIndex} disabled={!newIndexRaw || !newIndexDisplay}>
                                    <Plus className="h-4 w-4 mr-2" /> افزودن ایندکس
                                </Button>
                            </div>
                            
                            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[500px] overflow-y-auto">
                                {loading ? (
                                    <div className="p-8 text-center text-muted-foreground">در حال بارگذاری...</div>
                                ) : indices.length === 0 ? (
                                    <div className="p-8 text-center text-muted-foreground">هیچ ایندکسی تعریف نشده است</div>
                                ) : (
                                    indices.map(idx => (
                                        <div 
                                            key={idx.id} 
                                            className={`p-4 flex items-center justify-between cursor-pointer transition-colors ${selectedIndex?.id === idx.id ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-500' : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'}`}
                                            onClick={() => setSelectedIndex(idx)}
                                        >
                                            <div className="flex flex-col">
                                                <span className="font-semibold text-slate-800 dark:text-slate-200">{idx.display_name}</span>
                                                <span className="text-xs font-mono text-slate-500 mt-1">{idx.raw_index}</span>
                                            </div>
                                            <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700 hover:bg-red-50" onClick={(e) => { e.stopPropagation(); handleDeleteIndex(idx.id); }}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Fields Column */}
                <div className="lg:col-span-8 space-y-4">
                    {selectedIndex ? (
                        <Card className="border-t-4 border-t-emerald-500 shadow-sm h-full">
                            <CardHeader className="bg-slate-50 dark:bg-slate-900/50 pb-4 border-b border-slate-100 dark:border-slate-800">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <CardTitle className="text-lg flex items-center gap-2">
                                            <AlignLeft className="h-5 w-5 text-emerald-500" />
                                            فیلدهای ایندکس: {selectedIndex.display_name}
                                        </CardTitle>
                                        <CardDescription className="mt-1 font-mono text-xs">
                                            Index: {selectedIndex.raw_index}
                                        </CardDescription>
                                    </div>
                                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                                        {selectedIndex.fields?.length || 0} فیلد
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="p-4 bg-white dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col md:flex-row gap-3 items-end">
                                        <div className="w-full md:w-1/3">
                                            <label className="text-xs font-medium text-slate-500 mb-1 block">نام اصلی فیلد در دیتابیس</label>
                                            <Input 
                                                placeholder="مثلاً national_id" 
                                                value={newFieldRaw}
                                                onChange={(e) => setNewFieldRaw(e.target.value)}
                                                className="font-mono text-left" dir="ltr"
                                            />
                                        </div>
                                        <div className="w-full md:w-1/3">
                                            <label className="text-xs font-medium text-slate-500 mb-1 block">نام نمایشی برای کاربر</label>
                                            <Input 
                                                placeholder="مثلاً کد ملی" 
                                                value={newFieldDisplay}
                                                onChange={(e) => setNewFieldDisplay(e.target.value)}
                                            />
                                        </div>
                                        <Button className="w-full md:w-auto" onClick={handleCreateField} disabled={!newFieldRaw || !newFieldDisplay}>
                                            <Plus className="h-4 w-4 mr-2" /> ثبت فیلد
                                        </Button>
                                    </div>
                                </div>
                                
                                <div className="p-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {selectedIndex.fields?.length === 0 ? (
                                            <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-lg">
                                                هیچ فیلدی برای این ایندکس تعریف نشده است.
                                            </div>
                                        ) : (
                                            selectedIndex.fields?.map(field => (
                                                <div key={field.id} className="flex items-center justify-between p-3 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors bg-white dark:bg-slate-950">
                                                    <div className="flex flex-col overflow-hidden">
                                                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{field.display_name}</span>
                                                        <span className="text-xs font-mono text-slate-500 truncate mt-1 bg-slate-100 dark:bg-slate-900 px-1 rounded w-fit">{field.raw_field}</span>
                                                    </div>
                                                    <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 w-8 ml-2 flex-shrink-0" onClick={() => handleDeleteField(field.id)}>
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center p-12 text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900/20">
                            <Database className="h-16 w-16 mb-4 opacity-20" />
                            <h3 className="text-xl font-medium text-slate-600 dark:text-slate-400">یک ایندکس را انتخاب کنید</h3>
                            <p className="mt-2 text-center text-sm">
                                برای مشاهده و مدیریت فیلدها، روی یکی از ایندکس‌های موجود در لیست سمت راست کلیک کنید یا یک ایندکس جدید بسازید.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
