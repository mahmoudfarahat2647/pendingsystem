"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
	type CallGroup,
	resolveRowGroupKey,
	UNGROUPED_GROUP_KEY,
} from "@/domain/call-groups/callGroups";
import type { PendingRow } from "@/types";

export const COLLAPSED_CALL_GROUPS_STORAGE_KEY =
	"pending-sys-call-groups-collapsed-v1";

function readCollapsedFromStorage(): Set<string> {
	if (typeof window === "undefined") return new Set();
	try {
		const raw = window.localStorage.getItem(COLLAPSED_CALL_GROUPS_STORAGE_KEY);
		if (!raw) return new Set();
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return new Set();
		return new Set(parsed.filter((v): v is string => typeof v === "string"));
	} catch {
		return new Set();
	}
}

function writeCollapsedToStorage(keys: ReadonlySet<string>): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(
			COLLAPSED_CALL_GROUPS_STORAGE_KEY,
			JSON.stringify(Array.from(keys)),
		);
	} catch {
		// Ignore quota / privacy mode storage errors
	}
}

/**
 * Hydration-safe per-browser collapse state for Call List groups.
 * Automatically prunes deleted group IDs whenever `groups` updates.
 */
export function useCollapsedCallGroups(
	groups: readonly CallGroup[] | undefined,
) {
	const [collapsedGroupKeys, setCollapsedGroupKeys] = useState<Set<string>>(
		() => new Set(),
	);
	const collapsedGroupKeysRef = useRef<Set<string>>(collapsedGroupKeys);
	const hydratedRef = useRef(false);

	// Hydrate after mount to keep SSR and initial client render identical.
	useEffect(() => {
		const stored = readCollapsedFromStorage();
		hydratedRef.current = true;
		collapsedGroupKeysRef.current = stored;
		setCollapsedGroupKeys(stored);
	}, []);

	// Prune deleted custom group IDs once groups load.
	useEffect(() => {
		if (!hydratedRef.current || !groups) return;
		const validIds = new Set(groups.map((g) => g.id));
		const current = collapsedGroupKeysRef.current;
		let changed = false;
		const next = new Set<string>();
		for (const key of current) {
			if (key === UNGROUPED_GROUP_KEY || validIds.has(key)) {
				next.add(key);
			} else {
				changed = true;
			}
		}
		if (changed) {
			collapsedGroupKeysRef.current = next;
			writeCollapsedToStorage(next);
			setCollapsedGroupKeys(next);
		}
	}, [groups]);

	const toggleGroup = useCallback((groupKey: string) => {
		const next = new Set(collapsedGroupKeysRef.current);
		if (next.has(groupKey)) {
			next.delete(groupKey);
		} else {
			next.add(groupKey);
		}
		collapsedGroupKeysRef.current = next;
		writeCollapsedToStorage(next);
		setCollapsedGroupKeys(next);
	}, []);

	const expandGroups = useCallback((groupKeys: Iterable<string>): boolean => {
		const current = collapsedGroupKeysRef.current;
		let next: Set<string> | null = null;
		let expandedAny = false;
		for (const key of groupKeys) {
			if (current.has(key)) {
				if (!next) next = new Set(current);
				next.delete(key);
				expandedAny = true;
			}
		}
		if (!next) return false;
		collapsedGroupKeysRef.current = next;
		writeCollapsedToStorage(next);
		setCollapsedGroupKeys(next);
		return expandedAny;
	}, []);

	const expandGroupsForRows = useCallback(
		(
			rows: readonly Pick<PendingRow, "callGroupId">[],
			validGroupIds: ReadonlySet<string>,
		): boolean => {
			const keys = new Set<string>();
			for (const row of rows) {
				keys.add(resolveRowGroupKey(row, validGroupIds));
			}
			return expandGroups(keys);
		},
		[expandGroups],
	);

	return {
		collapsedGroupKeys,
		toggleGroup,
		expandGroups,
		expandGroupsForRows,
	};
}
