"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { LocalizedScope } from "@/components/shared/LocalizedScope";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
	type UpdateCallGroupInput,
	type UpdateCallGroupResponse,
} from "@/schemas/callGroup.schema";
import { CallGroupApiError } from "@/services/call-groups/callGroupService";
import { CallGroupColorPicker } from "./CallGroupColorPicker";
import { resolveCallGroupNameError } from "./callGroupFormUtils";

export type CallGroupEditMode = "rename" | "color";

interface CallGroupEditDialogProps {
	group: CallGroup | null;
	mode: CallGroupEditMode;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	existingGroups: readonly CallGroup[];
	onSaveGroup: (
		id: string,
		patch: UpdateCallGroupInput,
	) => Promise<UpdateCallGroupResponse>;
}

export function CallGroupEditDialog({
	group,
	mode,
	open,
	onOpenChange,
	existingGroups,
	onSaveGroup,
}: CallGroupEditDialogProps) {
	const { t, lang, dir } = useT();
	const inputId = useId();
	const errorId = useId();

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
			name: group?.name ?? "",
			color: group?.color ?? CALL_GROUP_COLORS[5],
		},
	});

	const selectedColor = watch("color");

	useEffect(() => {
		if (open && group) {
			reset({ name: group.name, color: group.color });
		}
	}, [open, group, reset]);

	const onSubmit = handleSubmit(async (values) => {
		if (!group) return;

		if (hasDuplicateCallGroupName(existingGroups, values.name, group.id)) {
			setError("name", {
				type: "validate",
				message: t("callGroups.nameDuplicate"),
			});
			return;
		}

		const patch: UpdateCallGroupInput = {};
		if (values.name.trim() !== group.name) {
			patch.name = values.name;
		}
		if (values.color !== group.color) {
			patch.color = values.color;
		}

		if (Object.keys(patch).length === 0) {
			onOpenChange(false);
			return;
		}

		try {
			await onSaveGroup(group.id, patch);
			toast.success(
				t("callGroups.updatedSuccess", { name: values.name.trim() }),
			);
			onOpenChange(false);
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
					: t("callGroups.errorUpdate"),
			);
		}
	});

	const nameError = errors.name
		? resolveCallGroupNameError(errors.name.message, t)
		: undefined;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				dir={dir}
				closeLabel={t("common.close")}
				className="sm:max-w-[400px] max-h-[85dvh] flex flex-col overflow-hidden bg-card text-foreground border-border"
			>
				<DialogHeader className="shrink-0">
					<DialogTitle>
						<LocalizedScope lang={lang}>
							{mode === "rename"
								? t("callGroups.rename")
								: t("callGroups.changeColor")}
						</LocalizedScope>
					</DialogTitle>
					<DialogDescription>
						<LocalizedScope lang={lang}>
							{t("callGroups.editGroupDescription")}
						</LocalizedScope>
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={onSubmit} className="flex flex-1 min-h-0 flex-col">
					<div className="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain py-3 pr-2 [scrollbar-gutter:stable]">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={inputId} className="text-xs font-medium">
								<LocalizedScope lang={lang}>
									{t("callGroups.groupNameLabel")}
								</LocalizedScope>
							</Label>
							<Input
								id={inputId}
								autoFocus={mode === "rename"}
								maxLength={CALL_GROUP_NAME_MAX}
								placeholder={t("callGroups.groupNamePlaceholder")}
								aria-invalid={Boolean(nameError)}
								aria-describedby={nameError ? errorId : undefined}
								className="h-9 text-sm bg-background border-input text-foreground"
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

					<DialogFooter className="shrink-0 border-t border-border pt-3 gap-2 sm:space-x-0">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={() => onOpenChange(false)}
							disabled={isSubmitting}
						>
							<LocalizedScope lang={lang}>{t("common.cancel")}</LocalizedScope>
						</Button>
						<Button type="submit" size="sm" disabled={isSubmitting}>
							<LocalizedScope lang={lang}>
								{isSubmitting ? t("common.saving") : t("callGroups.saveGroup")}
							</LocalizedScope>
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
