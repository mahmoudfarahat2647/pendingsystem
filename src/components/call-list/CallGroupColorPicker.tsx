"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import {
	CALL_GROUP_COLORS,
	type CallGroupColor,
} from "@/domain/call-groups/callGroups";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { getCallGroupColorStyle } from "./callGroupTheme";

interface CallGroupColorPickerProps {
	value: CallGroupColor;
	onChange: (color: CallGroupColor) => void;
	disabled?: boolean;
}

export function CallGroupColorPicker({
	value,
	onChange,
	disabled = false,
}: CallGroupColorPickerProps) {
	const { t } = useT();
	const legendId = useId();
	const radioGroupName = useId();

	return (
		<fieldset
			className="m-0 flex flex-col gap-2 border-0 p-0"
			disabled={disabled}
		>
			<legend
				id={legendId}
				className="text-xs font-medium text-foreground leading-none"
			>
				{t("callGroups.groupColorLabel")}
			</legend>
			<div className="grid grid-cols-5 gap-2 pt-1">
				{CALL_GROUP_COLORS.map((color) => {
					const isSelected = value === color;
					const style = getCallGroupColorStyle(color);
					const label = t(`callGroups.colors.${color}`);

					return (
						<label
							key={color}
							title={label}
							className={cn(
								"relative inline-flex size-8 items-center justify-center rounded-full cursor-pointer",
								disabled && "cursor-not-allowed opacity-50",
							)}
						>
							<input
								type="radio"
								name={radioGroupName}
								value={color}
								checked={isSelected}
								disabled={disabled}
								aria-label={label}
								onChange={() => onChange(color)}
								className="peer sr-only"
							/>
							<span
								aria-hidden="true"
								className={cn(
									"flex size-8 items-center justify-center rounded-full border border-border/60 transition-transform peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background hover:scale-105",
									style.swatchBg,
									isSelected &&
										"ring-2 ring-ring ring-offset-2 ring-offset-background scale-105",
								)}
							>
								{isSelected && (
									<Check
										aria-hidden="true"
										className={cn(
											"size-3.5 stroke-[2.5]",
											style.checkIconClass,
										)}
									/>
								)}
							</span>
						</label>
					);
				})}
			</div>
		</fieldset>
	);
}
