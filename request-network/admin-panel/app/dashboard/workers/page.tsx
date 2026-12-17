"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { RefreshCw, Loader2, PlayCircle, Clock, CheckCircle2, XCircle, History, Activity, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { adminTasksService, celerySchedulesService, type QueueStats, type WorkerStats, type PendingTask, type CelerySchedule } from "@/lib/services/admin-api";

export default function BackgroundJobsPage() {
    const [activeTab, setActiveTab] = useState("schedules");
    const [loading, setLoading] = useState(true);

    // State
    const [queueStats, setQueueStats] = useState<QueueStats | null>(null);
    const [workerStats, setWorkerStats] = useState<WorkerStats[]>([]);
    const [pendingTasks, setPendingTasks] = useState<PendingTask[]>([]);
    const [schedules, setSchedules] = useState<CelerySchedule[]>([]);

    const refreshAll = async () => {
        setLoading(true);
        try {
            const [qStats, wStats, pTasks, scheds] = await Promise.all([
                adminTasksService.getQueueStats(),
                adminTasksService.getWorkersStats(),
                adminTasksService.getPendingTasks(),
                celerySchedulesService.getSchedules()
            ]);

            setQueueStats(qStats);
            setWorkerStats(wStats);
            setPendingTasks(pTasks);
            setSchedules(scheds);
        } catch (error) {
            console.error("Error fetching background jobs data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        refreshAll();
        // Auto refresh every 10 seconds
        const interval = setInterval(refreshAll, 10000);
        return () => clearInterval(interval);
    }, []);

    const handleUpdateSchedule = async (name: string, intervalSeconds: number) => {
        try {
            await celerySchedulesService.updateSchedule(name, intervalSeconds);
            refreshAll();
        } catch (err) {
            console.error("Error updating schedule", err);
            alert("خطا در بروزرسانی زمان‌بندی");
        }
    };

    return (
        <div className="container mx-auto p-6 space-y-8 animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent pb-1">
                        وضعیت پردازش‌های پس‌زمینه
                    </h1>
                    <p className="text-muted-foreground mt-2 text-sm md:text-base">
                        نظارت بر ورکرها، مدیریت زمان‌بندی تسک‌های دوره‌ای (Celery Beat) و وضعیت صف‌ها
                    </p>
                </div>
                <Button 
                    variant="default" 
                    onClick={refreshAll} 
                    disabled={loading}
                    className="shadow-md hover:shadow-lg transition-all"
                >
                    <RefreshCw className={`h-4 w-4 ml-2 ${loading ? "animate-spin" : ""}`} />
                    به‌روزرسانی
                </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                <Card className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800 border-l-4 border-l-blue-500 shadow-sm hover:shadow-md transition-all">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">تسک‌های در صف</CardTitle>
                        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                            <History className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold tracking-tight">{queueStats?.default_queue_length || 0}</div>
                        <p className="text-xs text-muted-foreground mt-2 font-medium flex items-center">
                            <Activity className="h-3 w-3 mr-1" /> در انتظار اجرای ورکر
                        </p>
                    </CardContent>
                </Card>
                
                <Card className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800 border-l-4 border-l-violet-500 shadow-sm hover:shadow-md transition-all">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">تسک‌های زمان‌بندی شده</CardTitle>
                        <div className="p-2 bg-violet-100 dark:bg-violet-900/30 rounded-full">
                            <Clock className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold tracking-tight">{schedules.length}</div>
                        <p className="text-xs text-muted-foreground mt-2 font-medium flex items-center">
                            <Zap className="h-3 w-3 mr-1" /> تسک‌های فعال در Celery Beat
                        </p>
                    </CardContent>
                </Card>
                
                <Card className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800 border-l-4 border-l-emerald-500 shadow-sm hover:shadow-md transition-all">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">وضعیت ورکرها</CardTitle>
                        <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-full">
                            <PlayCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold tracking-tight">
                            {workerStats.filter(w => !w.offline).length} <span className="text-lg text-muted-foreground font-normal">/ {workerStats.length}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 font-medium flex items-center">
                            <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-500" /> ورکرهای آنلاین و آماده به کار
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Tabs defaultValue="schedules" value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                <TabsList className="grid w-full grid-cols-3 md:w-[600px] bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <TabsTrigger value="schedules" className="rounded-lg transition-all data-[state=active]:bg-white dark:data-[state=active]:bg-slate-700 data-[state=active]:shadow-sm">زمان‌بندی تسک‌ها</TabsTrigger>
                    <TabsTrigger value="queue" className="rounded-lg transition-all data-[state=active]:bg-white dark:data-[state=active]:bg-slate-700 data-[state=active]:shadow-sm">صف عملیات</TabsTrigger>
                    <TabsTrigger value="workers" className="rounded-lg transition-all data-[state=active]:bg-white dark:data-[state=active]:bg-slate-700 data-[state=active]:shadow-sm">جزئیات ورکرها</TabsTrigger>
                </TabsList>

                <TabsContent value="schedules" className="space-y-4 outline-none">
                    <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
                        <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Clock className="h-5 w-5 text-primary" />
                                مدیریت زمان‌بندی (Celery Beat)
                            </CardTitle>
                            <CardDescription>
                                در این بخش می‌توانید دوره‌های تناوب همگام‌سازی و تسک‌های خودکار را تنظیم کنید
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {schedules.map((schedule, index) => (
                                    <div 
                                        key={schedule.name} 
                                        className="flex flex-col md:flex-row items-start md:items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                                        style={{ animationDelay: `${index * 50}ms` }}
                                    >
                                        <div className="flex flex-col gap-2 w-full md:w-auto">
                                            <span className="font-semibold text-base text-slate-900 dark:text-slate-100">{schedule.name}</span>
                                            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono bg-slate-100 dark:bg-slate-900 px-2.5 py-1 rounded-md w-fit border border-slate-200 dark:border-slate-700">
                                                {schedule.task}
                                            </span>
                                        </div>
                                        <div className="flex flex-row items-center gap-4 mt-4 md:mt-0 w-full md:w-auto justify-between md:justify-end">
                                            <div className="flex items-center gap-3">
                                                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">تناوب (ثانیه):</span>
                                                <input 
                                                    type="number" 
                                                    className="flex h-10 w-28 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all font-mono"
                                                    defaultValue={schedule.interval || 0}
                                                    onBlur={(e) => {
                                                        const val = parseInt(e.target.value);
                                                        if (val !== schedule.interval && val > 0) {
                                                            handleUpdateSchedule(schedule.name, val);
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <Badge variant={schedule.enabled ? "default" : "secondary"} className={schedule.enabled ? "bg-emerald-500 hover:bg-emerald-600 text-white" : ""}>
                                                {schedule.enabled ? "فعال" : "غیرفعال"}
                                            </Badge>
                                        </div>
                                    </div>
                                ))}
                                {schedules.length === 0 && !loading && (
                                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                                        <Clock className="h-12 w-12 text-slate-300 dark:text-slate-600 mb-4" />
                                        <p>هیچ زمان‌بندی یافت نشد.</p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="queue" className="space-y-4 outline-none">
                    <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
                        <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 pb-4 gap-4">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <History className="h-5 w-5 text-primary" />
                                    تسک‌های در حال انتظار
                                </CardTitle>
                                <CardDescription className="mt-1">فهرست تسک‌هایی که در صف قرار دارند</CardDescription>
                            </div>
                            <Button 
                                variant="destructive" 
                                size="sm" 
                                className="shadow-sm"
                                onClick={async () => {
                                    if (window.confirm("آیا از حذف تمام تسک‌های صف اطمینان دارید؟ این عمل غیر قابل بازگشت است.")) {
                                        await adminTasksService.clearQueue();
                                        refreshAll();
                                    }
                                }}
                            >
                                <XCircle className="h-4 w-4 ml-2" />
                                پاکسازی کل صف
                            </Button>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {pendingTasks.map((task) => (
                                    <div key={task.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                        <div>
                                            <h4 className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                                <Activity className="h-4 w-4 text-blue-500" />
                                                {task.name}
                                            </h4>
                                            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-2 flex flex-wrap gap-4 bg-slate-100 dark:bg-slate-900 p-2 rounded-md border border-slate-200 dark:border-slate-700">
                                                <span className="flex items-center gap-1"><span className="text-slate-400">ID:</span> {task.id.slice(0, 8)}...</span>
                                                <span className="flex items-center gap-1"><span className="text-slate-400">Created:</span> {new Date(task.created_at).toLocaleString('fa-IR')}</span>
                                            </div>
                                        </div>
                                        <Button 
                                            variant="outline" 
                                            size="sm" 
                                            className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 dark:border-red-900/30"
                                            onClick={async () => {
                                                await adminTasksService.skipTask(task.id);
                                                refreshAll();
                                            }}
                                        >
                                            <XCircle className="h-4 w-4 ml-2" />
                                            لغو تسک
                                        </Button>
                                    </div>
                                ))}
                                {pendingTasks.length === 0 && !loading && (
                                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                                        <CheckCircle2 className="h-12 w-12 text-emerald-400 dark:text-emerald-600 mb-4 opacity-50" />
                                        <p>صف پردازش کاملاً خالی است</p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="workers" className="space-y-4 outline-none">
                    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                        {workerStats.map((worker) => (
                            <Card key={worker.worker_name} className={`overflow-hidden shadow-sm transition-all hover:shadow-md border-t-4 ${worker.offline ? 'border-t-red-500' : 'border-t-emerald-500'}`}>
                                <CardHeader className={`pb-4 ${worker.offline ? 'bg-red-50 dark:bg-red-950/20' : 'bg-emerald-50 dark:bg-emerald-950/20'} border-b border-slate-100 dark:border-slate-800`}>
                                    <div className="flex justify-between items-start">
                                        <div className="space-y-1">
                                            <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-100 break-all">
                                                {worker.worker_name.split('@')[1] || worker.worker_name}
                                            </CardTitle>
                                            <CardDescription className="text-xs font-mono">
                                                Node: {worker.worker_name.split('@')[0] || 'celery'}
                                            </CardDescription>
                                        </div>
                                        <Badge variant={worker.offline ? "destructive" : "default"} className={!worker.offline ? "bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm" : "shadow-sm"}>
                                            {worker.offline ? "Offline" : "Online"}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-5">
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center text-sm p-2 rounded-md bg-slate-50 dark:bg-slate-800/50">
                                            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                                <Activity className="h-4 w-4" />
                                                Concurrency:
                                            </span>
                                            <span className="font-semibold text-slate-700 dark:text-slate-200">{worker.max_concurrency}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-sm p-2 rounded-md bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30">
                                            <span className="text-blue-600 dark:text-blue-400 flex items-center gap-2">
                                                <PlayCircle className="h-4 w-4" />
                                                Active Tasks:
                                            </span>
                                            <span className="font-bold text-blue-700 dark:text-blue-400">{worker.active_tasks}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-sm p-2 rounded-md bg-slate-50 dark:bg-slate-800/50">
                                            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                                <CheckCircle2 className="h-4 w-4" />
                                                Processed:
                                            </span>
                                            <span className="font-semibold text-slate-700 dark:text-slate-200">{worker.processed_tasks}</span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                        
                        {workerStats.length === 0 && !loading && (
                            <div className="col-span-full flex flex-col items-center justify-center py-12 text-muted-foreground border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <XCircle className="h-12 w-12 text-red-400 mb-4 opacity-70" />
                                <p className="text-lg font-medium text-slate-600 dark:text-slate-300">هیچ ورکری یافت نشد</p>
                                <p className="text-sm mt-2">اطمینان حاصل کنید که سرویس Celery Worker در حال اجراست.</p>
                            </div>
                        )}
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
