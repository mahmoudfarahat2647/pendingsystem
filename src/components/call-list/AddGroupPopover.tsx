"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { LocalizedScope } from "@/components/shared/LocalizedScope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	CALL_GROUP_COLORS,
	CALL_GROUP_NAME_MAX,
	type CallGroup,
	hasDuplicateCallGroupName,
} from "@/domain/call-groups/callGroups";
import { useT } from "@/hooks/useT";
import {
	type CreateCallGroupInput,
	CreateCallGroupSchema,
} from "@/schemas/callGroup.schema";
import { CallGroupApiError } from "@/services/call-groups/callGroupService";
import { CallGroupColorPicker } from "./CallGroupColorPicker";
import { resolveCallGroupNameError } from "./callGroupFormUtils";

interface AddGroupPopoverProps {
	existingGroups: readonly CallGroup[];
	onCreateGroup: (input: CreateCallGroupInput) => Promise<CallGroup>;
	disabled?: boolean;
}

export function AddGroupPopover({
	existingGroups,
	onCreateGroup,
	disabled = false,
}: AddGroupPopoverProps) {
	const { t, lang, dir } = useT();
	const [open, setOpen] = useState(false);
	const inputId = useId();
	const errorId = useId();
	const descriptionId = useId();

	const {
		register,
		handleSubmit,
		setValue,
		watch,
		setError,
		reset,
		formState: { errors, isSubmitting },
	} = useForm<CreateCallGroupInput>({
		resolver: zodResolver(CreateCallGroupSchema),
		defaultValues: {
			name: "",
			color: CALL_GROUP_COLORS[5], // blue default
		},
	});

	const selectedColor = watch("color");

	useEffect(() => {
		if (!open) {
			reset({ name: "", color: CALL_GROUP_COLORS[5] });
		}
	}, [open, reset]);

	const onSubmit = handleSubmit(async (values) => {
		if (hasDuplicateCallGroupName(existingGroups, values.name)) {
			setError("name", {
				type: "validate",
				message: t("callGroups.nameDuplicate"),
			});
			return;
		}

		try {
			const created = await onCreateGroup(values);
			toast.success(t("callGroups.createdSuccess", { name: created.name }));
			setOpen(false);
		} catch (error: unknown) {
			if (error instanceof CallGroupApiError && error.status === 409) {
				setError("name", {
					type: "server",
					message: t("callGroups.nameDuplicate"),
				});
				return;
			}
			toast.error(
				error instanceof Error && error.message
					? error.message
					: t("callGroups.errorCreate"),
			);
		}
	});

	const nameError = errors.name
		? resolveCallGroupNameError(errors.name.message, t)
		: undefined;

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<Tooltip>
				<PopoverTrigger asChild>
					<TooltipTrigger asChild>
						<Button
							type="button"
							size="icon"
							variant="ghost"
							aria-label={t("callGroups.addGroup")}
							disabled={disabled}
							className="size-8 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
						>
							<Plus aria-hidden="true" className="size-4" />
						</Button>
					</TooltipTrigger>
				</PopoverTrigger>
				<TooltipContent>
					<LocalizedScope lang={lang}>
						{t("callGroups.addGroup")}
					</LocalizedScope>
				</TooltipContent>
			</Tooltip>
			<PopoverContent
				dir={dir}
				side="bottom"
				align="start"
				aria-describedby={descriptionId}
				className="w-72 max-h-[85dvh] flex flex-col overflow-hidden p-0 bg-popover text-popover-foreground border-border shadow-md"
			>
				<div className="shrink-0 border-b border-border px-3.5 py-2.5">
					<h3 className="text-sm font-semibold text-foreground leading-tight">
						<LocalizedScope lang={lang}>
							{t("callGroups.addGroupTitle")}
						</LocalizedScope>
					</h3>
					<p
						id={descriptionId}
						className="mt-0.5 text-xs text-muted-foreground"
					>
						<LocalizedScope lang={lang}>
							{t("callGroups.addGroupDescription")}
						</LocalizedScope>
					</p>
				</div>

				<form onSubmit={onSubmit} className="flex flex-1 min-h-0 flex-col">
					<div className="flex flex-1 min-h-0 flex-col gap-3.5 overflow-y-auto overscroll-contain px-3.5 py-3 pe-2 [scrollbar-gutter:stable]">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={inputId} className="text-xs font-medium">
								<LocalizedScope lang={lang}>
									{t("callGroups.groupNameLabel")}
								</LocalizedScope>
							</Label>
							<Input
								id={inputId}
								autoFocus
								maxLength={CALL_GROUP_NAME_MAX}
								placeholder={t("callGroups.groupNamePlaceholder")}
								aria-invalid={Boolean(nameError)}
								aria-describedby={nameError ? errorId : undefined}
								className="h-8 text-xs bg-background border-input text-foreground"
								disabled={isSubmitting}
								{...register("name")}
							/>
							{nameError && (
								<p
									id={errorId}
									role="alert"
									className="text-xs font-medium text-destructive"
								>
									<LocalizedScope lang={lang}>{nameError}</LocalizedScope>
								</p>
							)}
						</div>

						<CallGroupColorPicker
							value={selectedColor}
							onChange={(color) =>
								setValue("color", color, { shouldValidate: true })
							}
							disabled={isSubmitting}
						/>
					</div>

					<div className="shrink-0 flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-3.5 py-2.5">
						<Button
							type="button"
							size="sm"
							variant="ghost"
							className="h-7 px-2.5 text-xs"
							onClick={() => setOpen(false)}
							disabled={isSubmitting}
						>
							<LocalizedScope lang={lang}>{t("common.cancel")}</LocalizedScope>
						</Button>
						<Button
							type="submit"
							size="sm"
							className="h-7 px-3 text-xs"
							disabled={isSubmitting}
						>
							<LocalizedScope lang={lang}>
								{isSubmitting
									? t("common.saving")
									: t("callGroups.createGroup")}
							</LocalizedScope>
						</Button>
					</div>
				</form>
			</PopoverContent>
		</Popover>
	);
}
