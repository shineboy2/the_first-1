"use client";

import { useState, useEffect } from "react";
import { requestService, RequestType } from "@/lib/services/admin-api";
import {
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    XCircle,
    Server,
    Search
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";

export default function RequestTypesPage() {
    const [requestTypes, setRequestTypes] = useState<RequestType[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    const fetchRequestTypes = async () => {
        try {
            setLoading(true);
            setError(null);
            const types = await requestService.getRequestTypes();
            setRequestTypes(types || []);
        } catch (err: any) {
            console.error("Error fetching request types:", err);
            setError(err.response?.data?.detail || "خطا در دریافت لیست انواع درخواست. لطفاً وضعیت همگام‌سازی را بررسی کنید.");
            setRequestTypes([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRequestTypes();
    }, []);

    const filteredTypes = requestTypes.filter(rt =>
        rt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (rt.description && rt.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <div className="flex items-center justify-between space-y-2">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">انواع درخواست (همگام‌شده)</h2>
                    <p className="text-muted-foreground mt-1">
                        مشاهده انواع درخواست‌هایی که از شبکه پاسخ (Response Network) دریافت شده‌اند.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button onClick={fetchRequestTypes} variant="outline" disabled={loading}>
                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                        بروزرسانی لیست
                    </Button>
                </div>
            </div>

            {error && (
                <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>خطا</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {!loading && requestTypes.length === 0 && !error && (
                <Alert className="bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/50 dark:border-amber-900/50 dark:text-amber-200">
                    <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <AlertTitle className="text-amber-800 dark:text-amber-200 font-semibold">هیچ نوع درخواستی یافت نشد</AlertTitle>
                    <AlertDescription className="mt-2 text-amber-700 dark:text-amber-300">
                        لیست انواع درخواست خالی است. این ممکن است به یکی از دلایل زیر باشد:
                        <ul className="list-disc list-inside mt-2 space-y-1">
                            <li>عملیات همگام‌سازی از شبکه پاسخ هنوز انجام نشده است.</li>
                            <li>شما در شبکه پاسخ دسترسی مجاز به هیچ نوع درخواستی ندارید.</li>
                            <li>فایل `latest.json` مربوط به انواع درخواست ایجاد نشده است.</li>
                        </ul>
                    </AlertDescription>
                </Alert>
            )}

            <Card className="border-t-4 border-t-primary shadow-md">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Server className="h-5 w-5 text-primary" />
                            لیست سرویس‌ها
                        </CardTitle>
                        <CardDescription>
                            مجموع انواع درخواست: {requestTypes.length}
                        </CardDescription>
                    </div>
                    <div className="relative w-64">
                        <Search className="absolute right-2 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="جستجو بر اساس نام..."
                            className="pr-8"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead>نام سرویس (Type)</TableHead>
                                    <TableHead>توضیحات</TableHead>
                                    <TableHead>تعداد پارامترها</TableHead>
                                    <TableHead>نسخه</TableHead>
                                    <TableHead>وضعیت</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">
                                            <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                                            <p className="mt-2 text-sm text-muted-foreground">در حال دریافت داده‌ها...</p>
                                        </TableCell>
                                    </TableRow>
                                ) : filteredTypes.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">
                                            موردی یافت نشد.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredTypes.map((rt) => (
                                        <TableRow key={rt.id || rt.name}>
                                            <TableCell className="font-medium" dir="ltr">
                                                <Badge variant="outline" className="font-mono bg-slate-50 text-slate-800">
                                                    {rt.name}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="max-w-[300px] truncate">
                                                {rt.description || <span className="text-muted-foreground text-sm">بدون توضیح</span>}
                                            </TableCell>
                                            <TableCell>
                                                {rt.parameters ? (
                                                    <Badge variant="secondary" className="font-mono">
                                                        {rt.parameters.length} param(s)
                                                    </Badge>
                                                ) : (
                                                    <span className="text-muted-foreground">-</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <span className="text-sm text-muted-foreground">{rt.version || '1.0.0'}</span>
                                            </TableCell>
                                            <TableCell>
                                                {rt.is_active ? (
                                                    <Badge className="bg-green-100 text-green-800 hover:bg-green-100/80 border-green-200">
                                                        <CheckCircle2 className="mr-1 h-3 w-3" /> فعال
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="destructive" className="bg-red-100 text-red-800 hover:bg-red-100/80 border-red-200">
                                                        <XCircle className="mr-1 h-3 w-3" /> غیرفعال
                                                    </Badge>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
