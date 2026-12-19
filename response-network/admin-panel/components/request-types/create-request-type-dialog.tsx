"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { requestService, externalApiService } from "@/lib/services/admin-api";
import type { ExternalAPI } from "@/lib/services/admin-api";
import { useToast } from "@/hooks/use-toast";

const createRequestTypeSchema = z.object({
    name: z.string().min(1, "نام الزامی است"),
    description: z.string().optional(),
    is_active: z.boolean().default(false),
    execution_method: z.string().default("elasticsearch"),
    external_api_id: z.string().optional().nullable(),
    object_storage_config_id: z.string().optional().nullable(),
});

type CreateRequestTypeFormData = z.infer<typeof createRequestTypeSchema>;

interface CreateRequestTypeDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
}

export function CreateRequestTypeDialog({
    open,
    onOpenChange,
    onSuccess,
}: CreateRequestTypeDialogProps) {
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(false);
    const [externalApis, setExternalApis] = useState<ExternalAPI[]>([]);
    const [loadingApis, setLoadingApis] = useState(false);
    
    // Add state for object storage configs
    const [objectStorageConfigs, setObjectStorageConfigs] = useState<any[]>([]);
    const [loadingStorage, setLoadingStorage] = useState(false);

    const form = useForm<CreateRequestTypeFormData>({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        resolver: zodResolver(createRequestTypeSchema) as any,
        defaultValues: {
            name: "",
            description: "",
            is_active: false,
            execution_method: "elasticsearch",
            external_api_id: null,
            object_storage_config_id: null,
        },
    });

    const executionMethod = form.watch("execution_method");

    useEffect(() => {
        if (open) {
            fetchExternalApis();
            fetchObjectStorageConfigs();
        }
    }, [open]);

    const fetchExternalApis = async () => {
        try {
            setLoadingApis(true);
            const apis = await externalApiService.getExternalAPIs();
            setExternalApis(apis);
        } catch (error) {
            console.error("Error fetching external apis:", error);
        } finally {
            setLoadingApis(false);
        }
    };

    const fetchObjectStorageConfigs = async () => {
        try {
            setLoadingStorage(true);
            const adminApiModule = await import('@/lib/services/admin-api');
            const adminApiDefault = adminApiModule.default;
            const configs = await adminApiDefault.objectStorageConfigService.getConfigs();
            setObjectStorageConfigs(Array.isArray(configs) ? configs : []);
        } catch (error) {
            console.error("Error fetching object storage configs:", error);
        } finally {
            setLoadingStorage(false);
        }
    };

    const onSubmit = async (data: CreateRequestTypeFormData) => {
        try {
            setIsLoading(true);
            await requestService.createRequestType(data);
            toast({ title: "نوع درخواست با موفقیت ایجاد شد", variant: "success" });
            form.reset();
            onSuccess();
            onOpenChange(false);
        } catch (error: any) {
            console.error("Error creating request type:", error);
            toast({ 
                title: "خطا در ایجاد نوع درخواست", 
                description: error.response?.data?.detail || "خطا در ایجاد نوع درخواست",
                variant: "destructive" 
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>ایجاد نوع درخواست جدید</DialogTitle>
                    <DialogDescription>
                        یک نوع درخواست جدید برای سیستم تعریف کنید
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>نام نوع درخواست</FormLabel>
                                    <FormControl>
                                        <Input placeholder="مثال: تحلیل متن" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>توضیحات</FormLabel>
                                    <FormControl>
                                        <Textarea
                                            placeholder="توضیحات مختصر در مورد این نوع درخواست"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />


                        <FormField
                            control={form.control}
                            name="execution_method"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>روش اجرا</FormLabel>
                                    <Select
                                        onValueChange={field.onChange}
                                        defaultValue={field.value}
                                    >
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="انتخاب روش اجرا" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="elasticsearch">Elasticsearch</SelectItem>
                                            <SelectItem value="external_api">API خارجی</SelectItem>
                                            <SelectItem value="file_request">درخواست فایلی (FTP)</SelectItem>
                                            <SelectItem value="object_storage">آبجکت استورج (Ceph/MinIO)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {executionMethod === "external_api" && (
                            <FormField
                                control={form.control}
                                name="external_api_id"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>API خارجی</FormLabel>
                                        <Select
                                            onValueChange={field.onChange}
                                            defaultValue={field.value || undefined}
                                        >
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder={loadingApis ? "در حال دریافت..." : "انتخاب API خارجی"} />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {externalApis && externalApis.length > 0 ? (
                                                    externalApis.map(api => (
                                                        <SelectItem key={api.id} value={api.id}>{api.name}</SelectItem>
                                                    ))
                                                ) : (
                                                    <SelectItem value="none" disabled>
                                                        {loadingApis ? "در حال دریافت..." : "هیچ API خارجی یافت نشد"}
                                                    </SelectItem>
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}

                        {executionMethod === "object_storage" && (
                            <FormField
                                control={form.control}
                                name="object_storage_config_id"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>انتخاب تنظیمات Object Storage</FormLabel>
                                        <Select
                                            onValueChange={field.onChange}
                                            value={field.value || ""}
                                        >
                                            <FormControl>
                                                <SelectTrigger disabled={loadingStorage}>
                                                    <SelectValue placeholder={loadingStorage ? "در حال بارگذاری..." : "انتخاب تنظیمات..."} />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {objectStorageConfigs.map((config) => (
                                                    <SelectItem key={config.id} value={config.id}>
                                                        {config.display_name || config.name}
                                                    </SelectItem>
                                                ))}
                                                {objectStorageConfigs.length === 0 && !loadingStorage && (
                                                    <SelectItem value="none" disabled>
                                                        هیچ تنظیمی یافت نشد
                                                    </SelectItem>
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <FormDescription>
                                            سرور Ceph یا MinIO که فایل‌ها از آن دانلود می‌شوند را انتخاب کنید
                                        </FormDescription>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                                disabled={isLoading}
                            >
                                انصراف
                            </Button>
                            <Button type="submit" disabled={isLoading}>
                                {isLoading && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
                                ایجاد
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
