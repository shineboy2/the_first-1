"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth-store";
import { requestService } from "@/lib/services/admin-api";
import type { Request } from "@/lib/services/admin-api";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, AlertCircle, RefreshCw, Search, Download } from "lucide-react";

interface RequestsState {
  requests: Request[];
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
  searchTerm: string;
  statusFilter: "all" | "pending" | "processing" | "completed" | "failed";
  sourceFilter: "all" | "ftp" | "direct";
}

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Eye } from "lucide-react";

export default function RequestsPage() {
  const router = useRouter();
  const { user: currentUser, isLoading: authLoading } = useAuthStore();
  const { toast } = useToast();
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [state, setState] = useState<RequestsState>({
    requests: [],
    total: 0,
    page: 1,
    pageSize: 50,
    loading: true,
    error: null,
    searchTerm: "",
    statusFilter: "all",
    sourceFilter: "all",
  });

  // Fetch requests
  useEffect(() => {
    const fetchRequests = async () => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));
        const skip = (state.page - 1) * state.pageSize;
        const data = await requestService.getRecentRequests(skip, state.pageSize);
        setState((prev) => ({
          ...prev,
          requests: data.requests,
          total: data.total,
          loading: false,
        }));
      } catch (error) {
        console.error("Error fetching requests:", error);
        setState((prev) => ({
          ...prev,
          loading: false,
          error: "خطا در دریافت لیست درخواست‌ها",
        }));
      }
    };

    if (!authLoading) {
      fetchRequests();
    }
  }, [authLoading, state.page, state.pageSize]);

  // Filter requests
  const filteredRequests = state.requests.filter((req) => {
    const matchesSearch =
      req.id.includes(state.searchTerm) ||
      req.user_id.includes(state.searchTerm) ||
      (req.name && req.name.includes(state.searchTerm));
    const matchesStatus =
      state.statusFilter === "all" || req.status === state.statusFilter;
    const matchesSource =
      state.sourceFilter === "all" || req.source === state.sourceFilter || (req.source == null && state.sourceFilter === "ftp");
    return matchesSearch && matchesStatus && matchesSource;
  });

  const handleRetry = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (!confirm("آیا مطمئن هستید که می‌خواهید مجدداً تلاش کنید؟")) return;

      await requestService.retryRequest(id);
      toast({ title: "درخواست مجدد ارسال شد", variant: "success" });
      handleRefresh(); // Reload list
    } catch {
      toast({ title: "خطا در ارسال درخواست تلاش مجدد", variant: "destructive" });
    }
  };

  const handleRetryAll = async () => {
    try {
      if (!confirm("آیا مطمئن هستید که می‌خواهید همه درخواست‌های ناموفق را مجدداً تلاش کنید؟")) return;

      setState((prev) => ({ ...prev, loading: true }));
      const result = await requestService.retryAllFailed();
      toast({ title: result.message, variant: "success" });
      handleRefresh();
    } catch {
      setState((prev) => ({ ...prev, loading: false }));
      toast({ title: "خطا در تلاش مجدد همه درخواست‌ها", variant: "destructive" });
    }
  };

  const handleReExportAll = async () => {
    try {
      if (!confirm("آیا مطمئن هستید که می‌خواهید نتایج ارسال نشده را دوباره در صف ارسال قرار دهید؟")) return;

      setState((prev) => ({ ...prev, loading: true }));
      const result = await requestService.reExportResults(undefined, true);
      toast({ title: result.message, variant: "success" });
      handleRefresh();
    } catch {
      setState((prev) => ({ ...prev, loading: false }));
      toast({ title: "خطا در بازنشانی وضعیت ارسال نتایج", variant: "destructive" });
    }
  };

  const handleRefresh = async () => {
    try {
      setState((prev) => ({ ...prev, loading: true }));
      const skip = (state.page - 1) * state.pageSize;
      const data = await requestService.getRecentRequests(skip, state.pageSize);
      setState((prev) => ({
        ...prev,
        requests: data.requests || [],
        total: data.total || 0,
        loading: false,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: "خطا در تازه‌سازی اطلاعات",
      }));
    }
  };

  const handleViewRequest = async (id: string) => {
    try {
      setLoadingDetails(true);
      // set partial request immediately to open modal
      const partialRequest = state.requests.find(r => r.id === id);
      if (partialRequest) {
        setSelectedRequest(partialRequest);
      }
      
      const fullRequest = await requestService.getRequestById(id);
      setSelectedRequest(fullRequest);
    } catch (error) {
      toast({ title: "خطا در دریافت جزئیات درخواست", variant: "destructive" });
    } finally {
      setLoadingDetails(false);
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    const normalized = status.toLowerCase();
    if (normalized === "completed_success") return "default";
    if (normalized === "completed_error") return "secondary";
    if (normalized === "completed") return "default";
    if (normalized === "failed") return "destructive";
    if (normalized === "processing") return "secondary";
    return "outline";
  };

  const getStatusLabel = (status: string) => {
    const normalized = status.toLowerCase();
    if (normalized === "completed_success") return "موفق ✓";
    if (normalized === "completed_error") return "تکمیل شده (خطا)";
    if (normalized === "completed") return "کامل شده";
    if (normalized === "processing") return "درحال پردازش";
    if (normalized === "failed") return "ناموفق";
    if (normalized === "pending") return "درانتظار";
    return status;
  };

  // Check auth
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    router.push("/login");
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="border-b bg-white dark:bg-gray-800">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                درخواست‌ها
              </h1>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                نظارت و مدیریت درخواست‌های سیستم
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={state.loading}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
              {state.requests.some(r => r.status === 'failed') && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleRetryAll}
                  disabled={state.loading}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  تلاش مجدد همه
                </Button>
              )}
              {state.requests.some(r => r.status === 'completed') && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleReExportAll}
                  disabled={state.loading}
                >
                  <Download className="h-4 w-4 mr-2" />
                  ارسال مجدد نتایج
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Error Alert */}
        {state.error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>خطا</AlertTitle>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-5 mb-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">کل درخواست‌ها</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{state.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">در انتظار</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-yellow-600">
                {state.requests.filter((r) => r.status === "pending").length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">موفق</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">
                {state.requests.filter((r) => (r as any).effective_status?.toLowerCase?.() === "completed_success" || (r.status === "completed" && !(r as any).has_error)).length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">خطا دار</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-600">
                {state.requests.filter((r) => (r as any).effective_status?.toLowerCase?.() === "completed_error" || ((r as any).has_error && r.status === "completed")).length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">ناموفق</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600">
                {state.requests.filter((r) => r.status === "failed").length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filter */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>جستجو و فیلتر</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2 flex-col sm:flex-row">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  placeholder="جستجو بر اساس ID یا کاربر"
                  value={state.searchTerm}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, searchTerm: e.target.value }))
                  }
                  className="pl-10"
                />
              </div>

              <div className="flex gap-1 flex-wrap">
                {(["all", "pending", "processing", "completed", "failed"] as const).map(
                  (status) => (
                    <Button
                      key={status}
                      variant={state.statusFilter === status ? "default" : "outline"}
                      size="sm"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          statusFilter: status,
                        }))
                      }
                    >
                      {status === "all" && "همه"}
                      {status === "pending" && "در انتظار"}
                      {status === "processing" && "پردازش"}
                      {status === "completed" && "تکمیل"}
                      {status === "failed" && "ناموفق"}
                    </Button>
                  )
                )}
              </div>
              <div className="flex gap-1 flex-wrap mt-2 sm:mt-0 sm:mr-4 border-r pr-4 border-gray-200 dark:border-gray-700">
                {(["all", "ftp", "direct"] as const).map(
                  (src) => (
                    <Button
                      key={src}
                      variant={state.sourceFilter === src ? "default" : "outline"}
                      size="sm"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          sourceFilter: src,
                        }))
                      }
                    >
                      {src === "all" && "همه منابع"}
                      {src === "ftp" && "شبکه درخواست (FTP)"}
                      {src === "direct" && "شبکه تراست (مستقیم)"}
                    </Button>
                  )
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Requests Table */}
        <Card>
          <CardHeader>
            <CardTitle>لیست درخواست‌ها</CardTitle>
            <CardDescription>{state.total} درخواست ثبت شده (نمایش صفحه {state.page})</CardDescription>
          </CardHeader>
          <CardContent>
            {state.loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID درخواست</TableHead>
                      <TableHead>کاربر</TableHead>
                      <TableHead>نام درخواست</TableHead>
                      <TableHead>نوع درخواست</TableHead>
                      <TableHead>روش اجرا</TableHead>
                      <TableHead>منبع</TableHead>
                      <TableHead>وضعیت</TableHead>
                      <TableHead>تاریخ ایجاد</TableHead>
                      <TableHead>آخرین به‌روز رسانی</TableHead>
                      <TableHead>عملیات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRequests.length > 0 ? (
                      filteredRequests.map((request) => (
                        <TableRow key={request.id}>
                          <TableCell className="font-mono text-sm">
                            {request.id.substring(0, 8)}...
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium text-sm">{request.username || "Unknown"}</span>
                              <span className="text-xs text-gray-400">{request.user_id.substring(0, 8)}...</span>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium text-sm">
                            {request.name || "-"}
                          </TableCell>
                          <TableCell className="font-medium text-sm">
                            {request.query_type || "نامشخص"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                (request as any).execution_method === "file_request"
                                  ? "border-purple-300 text-purple-700 dark:border-purple-600 dark:text-purple-300"
                                  : (request as any).execution_method === "external_api"
                                    ? "border-blue-300 text-blue-700 dark:border-blue-600 dark:text-blue-300"
                                    : "border-gray-300 text-gray-700 dark:border-gray-600 dark:text-gray-300"
                              }
                            >
                              {(request as any).execution_method === "file_request"
                                ? "درخواست فایلی"
                                : (request as any).execution_method === "external_api"
                                  ? "API خارجی"
                                  : "Elasticsearch"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={request.source === "direct" ? "default" : "secondary"}>
                              {request.source === "direct" ? "مستقیم" : "FTP"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2 items-center">
                              <Badge variant={getStatusBadgeVariant((request as any).effective_status || request.status)}>
                                {getStatusLabel((request as any).effective_status || request.status)}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                            {new Date(request.created_at).toLocaleDateString("fa-IR", {
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                            {new Date(request.updated_at).toLocaleDateString("fa-IR", {
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewRequest(request.id)}
                            >
                              <Eye className="h-4 w-4 ml-1" />
                              مشاهده
                            </Button>
                            {request.status === 'failed' && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="mr-2 text-red-500 hover:text-red-700 hover:bg-red-50"
                                onClick={(e) => handleRetry(request.id, e)}
                              >
                                <RefreshCw className="h-4 w-4 ml-1" />
                                تلاش مجدد
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8">
                          <p className="text-gray-500 dark:text-gray-400">
                            درخواستی یافت نشد
                          </p>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                
                {/* Pagination Controls */}
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-gray-500">
                    نمایش {(state.page - 1) * state.pageSize + 1} تا {Math.min(state.page * state.pageSize, state.total)} از {state.total}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={state.page <= 1 || state.loading}
                      onClick={() => setState(prev => ({ ...prev, page: prev.page - 1 }))}
                    >
                      قبلی
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={state.page * state.pageSize >= state.total || state.loading}
                      onClick={() => setState(prev => ({ ...prev, page: prev.page + 1 }))}
                    >
                      بعدی
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Details Dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>جزئیات درخواست {selectedRequest?.id.substring(0, 8)}</DialogTitle>
            <DialogDescription>
              اطلاعات کامل درخواست و پاسخ سیستم
            </DialogDescription>
          </DialogHeader>
          
          {loadingDetails && !selectedRequest?.query_params ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
            </div>
          ) : (
          <div className="flex-1 mt-4 overflow-y-auto">
            <div className="space-y-6 p-1">
              {/* User & ID Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 bg-gray-50 dark:bg-gray-800 p-3 rounded-md border">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-gray-500">درخواست کننده</span>
                    <span className="font-bold">{selectedRequest?.username || "Unknown"}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-500">شناسه کاربر</span>
                    <span className="font-mono text-xs text-gray-400">{selectedRequest?.user_id}</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-medium mb-1 text-gray-500">نوع کوئری</h4>
                  <p className="text-sm font-mono bg-gray-100 dark:bg-gray-800 p-2 rounded">
                    {selectedRequest?.query_type || selectedRequest?.request_type || "N/A"}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-medium mb-1 text-gray-500">کد رهگیری اصلی</h4>
                  <p className="text-sm font-mono bg-gray-100 dark:bg-gray-800 p-2 rounded">
                    {selectedRequest?.original_request_id || "N/A"}
                  </p>
                </div>
                <div className="col-span-2">
                  <h4 className="text-sm font-medium mb-1 text-gray-500">شناسه سیستم (ID)</h4>
                  <p className="text-sm font-mono bg-gray-100 dark:bg-gray-800 p-2 rounded">
                    {selectedRequest?.id}
                  </p>
                </div>
              </div>

              {/* Meta Content */}
              {selectedRequest?.meta && (
                <div>
                  <h4 className="text-sm font-medium mb-2">متادیتا (Subuser و داده‌های رهگیری)</h4>
                  <div className="rounded-md bg-gray-950 p-4 overflow-auto">
                    <pre className="text-xs text-gray-50 font-mono">
                      {JSON.stringify(selectedRequest.meta, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Request Content */}
              <div>
                <h4 className="text-sm font-medium mb-2">محتوای درخواست (Query Params)</h4>
                <div className="rounded-md bg-gray-950 p-4 overflow-auto">
                  {(() => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const params: any = selectedRequest?.content || selectedRequest?.query_params || {};
                    const isFaceRec = params.api_type === 'face_recognition';
                    if (isFaceRec && (params.file_data || params.base64Image)) {
                       const imgData = params.file_data || params.base64Image;
                       const imgSrc = imgData.startsWith('data:') ? imgData : `data:image/jpeg;base64,${imgData}`;
                       const displayParams = { ...params };
                       displayParams.file_data = "[BASE64_IMAGE_DATA]";
                       displayParams.base64Image = "[BASE64_IMAGE_DATA]";
                       return (
                         <div className="flex flex-col gap-4">
                           <div className="w-32 h-32 rounded overflow-hidden border border-gray-700">
                             {/* eslint-disable-next-line @next/next/no-img-element */}
                             <img src={imgSrc} alt="Sent" className="w-full h-full object-cover" />
                           </div>
                           <pre className="text-xs text-gray-50 font-mono">
                             {JSON.stringify(displayParams, null, 2)}
                           </pre>
                         </div>
                       );
                    }
                    return (
                      <pre className="text-xs text-gray-50 font-mono">
                        {JSON.stringify(params, null, 2)}
                      </pre>
                    );
                  })()}
                </div>
              </div>

              {/* Response/Result */}
              <div>
                <h4 className="text-sm font-medium mb-2">نتیجه / پاسخ</h4>
                {selectedRequest?.error ? (
                  <Alert variant="destructive">
                    <AlertTitle>خطا در پردازش</AlertTitle>
                    <AlertDescription>{selectedRequest.error}</AlertDescription>
                  </Alert>
                ) : (
                  <div className="rounded-md bg-gray-950 p-4 overflow-auto max-h-[400px]">
                    {(() => {
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      const result: any = selectedRequest?.result || {};
                      const apiResponse = result.api_response || result.results?.[0]?.api_response;
                      
                      if (apiResponse && Array.isArray(apiResponse.similar_faces)) {
                         // Render Face Recognition Custom Grid
                         return (
                           <div className="space-y-4">
                             <div className="text-white text-xs flex justify-between">
                               <span>تعداد تطابق: <strong className="text-blue-400">{apiResponse.total_matches}</strong></span>
                               <span>امتیاز دیتکت: <strong className="text-green-400">{(apiResponse.detection_score * 100).toFixed(1)}%</strong></span>
                             </div>
                             <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                               {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                               {apiResponse.similar_faces.map((face: any, i: number) => (
                                 <div key={i} className="bg-gray-800 rounded p-2 border border-gray-700 flex flex-col gap-2">
                                    <div className="flex justify-between items-center text-xs text-gray-300">
                                      <span className="font-bold truncate" title={face.dossier_name}>{face.dossier_name || 'ناشناس'}</span>
                                      <span className="text-green-400">{(face.confidence * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <div className="flex flex-col items-center">
                                        <span className="text-[10px] text-gray-500 mb-1">Thumbnail</span>
                                        {face.thumbnail_b64 ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img src={face.thumbnail_b64} alt="Thumb" className="w-full rounded object-cover aspect-square bg-gray-900" />
                                        ) : <div className="w-full aspect-square bg-gray-900 rounded flex items-center justify-center text-xs text-gray-600">N/A</div>}
                                      </div>
                                      <div className="flex flex-col items-center">
                                        <span className="text-[10px] text-gray-500 mb-1">Source</span>
                                        {face.source_photo_b64 ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img src={face.source_photo_b64} alt="Source" className="w-full rounded object-cover aspect-square bg-gray-900" />
                                        ) : <div className="w-full aspect-square bg-gray-900 rounded flex items-center justify-center text-xs text-gray-600">N/A</div>}
                                      </div>
                                    </div>
                                 </div>
                               ))}
                             </div>
                             
                             {/* Show full raw without base64 for debugging */}
                             <details className="mt-4 border-t border-gray-700 pt-2">
                               <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-300">نمایش پاسخ خام (بدون عکس)</summary>
                               <pre className="text-[10px] text-gray-400 font-mono mt-2 overflow-auto">
                                 {JSON.stringify({
                                   ...result,
                                   api_response: {
                                     ...apiResponse,
                                     // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                     similar_faces: apiResponse.similar_faces.map((f: any) => ({
                                       ...f,
                                       source_photo_b64: f.source_photo_b64 ? "[BASE64_IMAGE]" : "",
                                       thumbnail_b64: f.thumbnail_b64 ? "[BASE64_IMAGE]" : ""
                                     }))
                                   }
                                 }, null, 2)}
                               </pre>
                             </details>
                           </div>
                         );
                      }
                      
                      return (
                        <pre className="text-xs text-green-400 font-mono">
                          {JSON.stringify(result, null, 2)}
                        </pre>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
