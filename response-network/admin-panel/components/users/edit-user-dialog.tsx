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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { userService, profileTypeService } from "@/lib/services/admin-api";
import type { User, ProfileType } from "@/lib/services/admin-api";
import { useToast } from "@/hooks/use-toast";

const editUserSchema = z.object({
    email: z.string().email("ایمیل معتبر وارد کنید").optional(),
    full_name: z.string().min(1, "نام کامل الزامی است").optional(),
    profile_type: z.string().min(1, "نوع پروفایل الزامی است").optional(),
    priority: z.coerce.number().min(1, "حداقل اولویت ۱ است").max(10, "حداکثر اولویت ۱۰ است").optional(),
    daily_request_limit: z.number().min(1).default(1000),
    monthly_request_limit: z.number().min(1).default(10000),
    rate_limit_per_minute: z.number().min(1).default(10),
    rate_limit_per_hour: z.number().min(1).default(100),
    is_active: z.boolean().optional(),
    force_password_change: z.boolean().default(false),
    allowed_ips_str: z.string().optional(),
});

type EditUserFormData = z.infer<typeof editUserSchema>;

interface EditUserDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
    user: User | null;
}

export function EditUserDialog({
    open,
    onOpenChange,
    onSuccess,
    user,
}: EditUserDialogProps) {
    const { toast } = useToast();
    const [isLoading, setIsLoading] = useState(false);
    const [profileTypes, setProfileTypes] = useState<ProfileType[]>([]);
    const [loadingProfileTypes, setLoadingProfileTypes] = useState(false);

    const form = useForm<EditUserFormData>({
        resolver: zodResolver(editUserSchema),
        defaultValues: {
            email: "",
            full_name: "",
            profile_type: "user",
            priority: 5,
            daily_request_limit: 1000,
            monthly_request_limit: 10000,
            rate_limit_per_minute: 10,
            rate_limit_per_hour: 100,
            is_active: true,
            force_password_change: false,
            allowed_ips_str: "",
        },
    });

    useEffect(() => {
        const fetchProfileTypes = async () => {
            try {
                setLoadingProfileTypes(true);
                const types = await profileTypeService.getProfileTypes();
                // Filter out admin profile type for non-admin users
                setProfileTypes(types.filter(pt => 
                    pt.name !== "admin" || (user && (user.profile_type === "admin" || user.role === "admin"))
                ));
            } catch (error) {
                console.error("Error fetching profile types:", error);
            } finally {
                setLoadingProfileTypes(false);
            }
        };
        fetchProfileTypes();
    }, []);

    useEffect(() => {
        if (user) {
            form.reset({
                email: user.email,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                full_name: (user as any).full_name || "",
                profile_type: (user.profile_type || user.role || "user"),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                priority: (user as any).priority ?? 5,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                daily_request_limit: (user as any).daily_request_limit || 1000,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                monthly_request_limit: (user as any).monthly_request_limit || 10000,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                rate_limit_per_minute: (user as any).rate_limit_per_minute || 10,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                rate_limit_per_hour: (user as any).rate_limit_per_hour || 100,
                is_active: user.is_active,
                force_password_change: user.force_password_change || false,
                allowed_ips_str: (user.allowed_ips || []).join(", "),
            });
        }
    }, [user, form]);

    const onSubmit = async (data: EditUserFormData) => {
        if (!user) return;

        try {
            setIsLoading(true);
            const submitData = {
                ...data,
                priority: data.priority ?? 5,
                allowed_ips: data.allowed_ips_str ? data.allowed_ips_str.split(",").map(ip => ip.trim()).filter(Boolean) : []
            };
            // Remove the helper string field before sending
            // @ts-ignore
            delete submitData.allowed_ips_str;

            await userService.updateUser(user.id, submitData);
            toast({ title: "کاربر با موفقیت ویرایش شد", variant: "success" });
            onSuccess();
            onOpenChange(false);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            console.error("Error updating user:", error);
            const msg = error.response?.data?.detail || "خطا در ویرایش کاربر";
            form.setError("root", {
                message: msg,
            });
            toast({ title: "خطا در ویرایش کاربر", description: msg, variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    if (!user) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>ویرایش کاربر</DialogTitle>
                    <DialogDescription>
                        ویرایش اطلاعات کاربر: {user.username}
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        {form.formState.errors.root && (
                            <div className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded">
                                {form.formState.errors.root.message}
                            </div>
                        )}

                        <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded">
                            <p className="text-sm">
                                <span className="font-medium">نام کاربری:</span> {user.username}
                            </p>
                            <p className="text-sm mt-2">
                                <span className="font-medium">شناسه کاربر (UUID):</span> <span className="font-mono text-xs select-all">{user.id}</span>
                            </p>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                                نام کاربری و شناسه قابل تغییر نیستند
                            </p>
                        </div>

                        <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>ایمیل</FormLabel>
                                    <FormControl>
                                        <Input type="email" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="full_name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>نام کامل</FormLabel>
                                    <FormControl>
                                        <Input {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="profile_type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>نوع کاربر</FormLabel>
                                    <Select
                                        onValueChange={field.onChange}
                                        value={field.value}
                                    >
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="انتخاب کنید" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {loadingProfileTypes ? (
                                                <div className="flex justify-center p-2">
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                </div>
                                            ) : profileTypes.length > 0 ? (
                                                profileTypes.map((pt) => {
                                                    return (
                                                        <SelectItem key={pt.name} value={pt.name}>
                                                            {pt.display_name || pt.name}
                                                        </SelectItem>
                                                    );
                                                })
                                            ) : (
                                                <>
                                                    {user?.role === "admin" && <SelectItem value="admin">مدیر (Admin)</SelectItem>}
                                                    <SelectItem value="user">کاربر (User)</SelectItem>
                                                    <SelectItem value="viewer">بیننده (Viewer)</SelectItem>
                                                </>
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="priority"
                            render={({ field }: any) => (
                                <FormItem>
                                    <FormLabel>اولویت پردازش شبکه (۱ تا ۱۰)</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="number"
                                            min={1}
                                            max={10}
                                            placeholder="5"
                                            {...field}
                                            onChange={(e: any) =>
                                                field.onChange(parseInt(e.target.value) || 5)
                                            }
                                        />
                                    </FormControl>
                                    <FormDescription>
                                        اولویت پردازش درخواست‌های این کاربر در صف پردازش شبکه (۱ کمترین، ۱۰ بیشترین - پیش‌فرض: ۵)
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="rate_limit_per_minute"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>سقف درخواست در دقیقه</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="number"
                                                {...field}
                                                onChange={(e) =>
                                                    field.onChange(parseInt(e.target.value))
                                                }
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="rate_limit_per_hour"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>سقف درخواست در ساعت</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="number"
                                                {...field}
                                                onChange={(e) =>
                                                    field.onChange(parseInt(e.target.value))
                                                }
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="daily_request_limit"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>محدودیت روزانه</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="number"
                                                {...field}
                                                onChange={(e) =>
                                                    field.onChange(parseInt(e.target.value))
                                                }
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="monthly_request_limit"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>محدودیت ماهانه</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="number"
                                                {...field}
                                                onChange={(e) =>
                                                    field.onChange(parseInt(e.target.value))
                                                }
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField
                            control={form.control}
                            name="is_active"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                                    <div className="space-y-0.5">
                                        <FormLabel className="text-base">وضعیت کاربر</FormLabel>
                                        <FormDescription>
                                            کاربر فعال می‌تواند وارد سیستم شود
                                        </FormDescription>
                                    </div>
                                    <FormControl>
                                        <Switch
                                            checked={field.value}
                                            onCheckedChange={field.onChange}
                                        />
                                    </FormControl>
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="force_password_change"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-900/10">
                                    <div className="space-y-0.5">
                                        <FormLabel className="text-base">اجبار به تغییر رمز عبور</FormLabel>
                                        <FormDescription>
                                            کاربر در ورود بعدی مجبور به تغییر رمز خواهد شد
                                        </FormDescription>
                                    </div>
                                    <FormControl>
                                        <Switch
                                            checked={field.value}
                                            onCheckedChange={field.onChange}
                                        />
                                    </FormControl>
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="allowed_ips_str"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>آدرس‌های IP مجاز (با کاما جدا کنید)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="192.168.1.1, 10.0.0.1" {...field} />
                                    </FormControl>
                                    <FormDescription>
                                        خالی گذاشتن به معنی دسترسی از همه IPها است.
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => onOpenChange(false)}
                                disabled={isLoading}
                            >
                                انصراف
                            </Button>
                            <Button type="submit" disabled={isLoading}>
                                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                ذخیره تغییرات
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
