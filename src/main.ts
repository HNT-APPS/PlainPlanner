/*
 * Plain Planner - fills the daily plan note with weekly / monthly / yearly routines,
 * mirrors checkbox state back to the routine files and reviews past days.
 *
 * The pure logic lives in src/core (exported as `core` for the tests); the
 * Obsidian glue lives in src/plugin. esbuild bundles this file into main.js.
 *
 * Copyright (C) 2026 HNT Apps
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { PlainPlannerPlugin } from './plugin/plugin';
import { PlainPlannerSettingTab } from './plugin/settings-tab';
import { core } from './core/index';

export default PlainPlannerPlugin;
export { core, PlainPlannerSettingTab };
