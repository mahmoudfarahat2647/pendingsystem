"use client";

import {
	BorderBeam,
	type BorderBeamColorVariant,
	type BorderBeamProps,
	type BorderBeamSize,
	type BorderBeamTheme,
} from "border-beam";
import { cva, type VariantProps } from "class-variance-authority";
import { Search, X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export { BorderBeam, BorderBeam as default };
export type {
	BorderBeamColorVariant,
	BorderBeamProps,
	BorderBeamSize,
	BorderBeamTheme,
};

/**
 * CVA styling for the inner dark pill surface backed by CSS variables in globals.css.
 */
export const borderBeamSearchVariants = cva(
	"flex h-[42px] w-full items-center gap-[10px] rounded-[20px] bg-[var(--border-beam-surface)] px-[13px] [box-shadow:inset_0_0_0_1px_var(--border-beam-border),inset_0_0_50px_0_var(--border-beam-sheen)] transition-opacity",
	{
		variants: {
			disabled: {
				true: "cursor-not-allowed opacity-60",
				false: "",
			},
		},
		defaultVariants: {
			disabled: false,
		},
	},
);

export interface BorderBeamSearchProps
	extends Omit<
			React.InputHTMLAttributes<HTMLInputElement>,
			"value" | "onChange" | "size"
		>,
		Omit<VariantProps<typeof borderBeamSearchVariants>, "disabled"> {
	/** Controlled input value. */
	value: string;
	/** Called with the updated string whenever the input changes. */
	onChange: (value: string) => void;
	/** Called when the clear button is activated; falls back to `onChange("")` when omitted. */
	onClear?: () => void;
	/** Optional helper text rendered below the field and wired via `aria-describedby`. */
	helperText?: React.ReactNode;
	/** Accessible name for the clear button shown when `value` is non-empty. */
	clearLabel?: string;
	/** Optional class name applied to the inner pill container. */
	pillClassName?: string;
	/** Optional BorderBeam size preset (defaults to `"line"`). */
	beamSize?: BorderBeamSize;
	/** Optional BorderBeam color palette (defaults to `"colorful"`). */
	colorVariant?: BorderBeamColorVariant;
	/** Optional BorderBeam cycle duration in seconds (defaults to `3.1`). */
	duration?: number;
	/** Optional BorderBeam corner radius in pixels (defaults to `20`). */
	borderRadius?: number;
	/** Optional BorderBeam theme mode (defaults to `"dark"`). */
	beamTheme?: BorderBeamTheme;
}

function usePrefersReducedMotion(): boolean {
	const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);

	React.useEffect(() => {
		if (
			typeof window === "undefined" ||
			typeof window.matchMedia !== "function"
		) {
			return;
		}
		const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
		setPrefersReducedMotion(mediaQuery.matches);

		const handleChange = (event: MediaQueryListEvent) => {
			setPrefersReducedMotion(event.matches);
		};

		if (typeof mediaQuery.addEventListener === "function") {
			mediaQuery.addEventListener("change", handleChange);
			return () => mediaQuery.removeEventListener("change", handleChange);
		}
		mediaQuery.addListener(handleChange);
		return () => mediaQuery.removeListener(handleChange);
	}, []);

	return prefersReducedMotion;
}

/**
 * Token-backed search pill wrapped in an animated `BorderBeam` line effect.
 *
 * Keeps the keyboard `focus-within` ring on an outer non-`overflow-hidden` wrapper so
 * the focus outline is never clipped by the 64px inner beam clipping container.
 */
export const BorderBeamSearch = React.forwardRef<
	HTMLInputElement,
	BorderBeamSearchProps
>(
	(
		{
			value,
			onChange,
			onClear,
			placeholder = "Search",
			helperText,
			clearLabel = "Clear search",
			className,
			pillClassName,
			disabled = false,
			type = "search",
			beamSize = "line",
			colorVariant = "colorful",
			duration = 3.1,
			borderRadius = 20,
			beamTheme = "dark",
			"aria-label": ariaLabel,
			"aria-labelledby": ariaLabelledBy,
			"aria-describedby": ariaDescribedBy,
			...inputProps
		},
		forwardedRef,
	) => {
		const helperTextId = React.useId();
		const inputRef = React.useRef<HTMLInputElement | null>(null);
		const prefersReducedMotion = usePrefersReducedMotion();

		const setInputRef = React.useCallback(
			(node: HTMLInputElement | null) => {
				inputRef.current = node;
				if (typeof forwardedRef === "function") {
					forwardedRef(node);
				} else if (forwardedRef) {
					forwardedRef.current = node;
				}
			},
			[forwardedRef],
		);

		const handleClear = () => {
			if (disabled) {
				return;
			}
			if (onClear) {
				onClear();
			} else {
				onChange("");
			}
			inputRef.current?.focus();
		};

		const describedBy =
			[ariaDescribedBy, helperText ? helperTextId : undefined]
				.filter(Boolean)
				.join(" ") || undefined;

		const resolvedAriaLabel =
			ariaLabel ?? (ariaLabelledBy ? undefined : "Search");

		return (
			<div className={cn("w-full max-w-[366px]", className)}>
				<div
					data-reduced-motion={prefersReducedMotion ? "true" : undefined}
					className={cn(
						"w-full rounded-[64px] transition-shadow focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
						disabled && "cursor-not-allowed",
					)}
				>
					<div className="overflow-hidden rounded-[64px]">
						<BorderBeam
							size={beamSize}
							colorVariant={colorVariant}
							duration={duration}
							borderRadius={borderRadius}
							theme={beamTheme}
							active={!disabled && !prefersReducedMotion}
							className="border-beam-search-beam w-full"
						>
							<div
								className={cn(
									borderBeamSearchVariants({ disabled }),
									pillClassName,
								)}
							>
								<Search
									aria-hidden="true"
									className="size-5 shrink-0 text-[var(--border-beam-muted-foreground)]"
								/>
								<input
									{...inputProps}
									ref={setInputRef}
									type={type}
									value={value}
									disabled={disabled}
									placeholder={placeholder}
									aria-label={resolvedAriaLabel}
									aria-labelledby={ariaLabelledBy}
									aria-describedby={describedBy}
									onChange={(event) => onChange(event.target.value)}
									className="border-beam-search-input min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-[15px] leading-[18px] text-[var(--border-beam-foreground)] caret-[var(--border-beam-foreground)] outline-none placeholder:text-[var(--border-beam-muted-foreground)] focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed"
								/>
								{value.length > 0 ? (
									<button
										type="button"
										disabled={disabled}
										aria-label={clearLabel}
										onClick={handleClear}
										className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[var(--border-beam-muted-foreground)] transition-colors hover:text-[var(--border-beam-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-beam-foreground)] disabled:pointer-events-none disabled:opacity-40"
									>
										<X aria-hidden="true" className="size-4" />
									</button>
								) : null}
							</div>
						</BorderBeam>
					</div>
				</div>
				{helperText ? (
					<p
						id={helperTextId}
						className="mt-1.5 px-3 text-xs text-muted-foreground"
					>
						{helperText}
					</p>
				) : null}
			</div>
		);
	},
);

BorderBeamSearch.displayName = "BorderBeamSearch";
