/*
 * JGrapes Event Driven Framework
 * Copyright (C) 2026  Michael N. Lipp
 *
 * This program is free software; you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation; either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License
 * for more details.
 *
 * You should have received a copy of the GNU Affero General Public License along
 * with this program; if not, see <http://www.gnu.org/licenses/>.
 */

import JGConsole, { NotificationType } from "jgconsole";
import Alpine from "alpinejs";

interface HelloAlpineState {
    worldVisible: boolean;
}

/**
 * Store for conlet related state. An instance is made available
 * as global object.
 */
class HelloAlpineDataStore extends Map<string, HelloAlpineState> {

    // Provide functions as properties for calls from
    // data-jgwc-on-load and -unload
    onUnload = function(conletEl: HTMLElement, isUpdate: boolean) {
        JGConsole.notification("World Preview Removed!",
            { type: NotificationType.Warning, autoClose: 5000 });
    };
    
    initXData = function(conletEl: HTMLElement, data: any) {
        const conletId = conletEl.closest("[data-conlet-id]")!
            .getAttribute("data-conlet-id")!;
        data.conletId = conletId;
        data.state = Alpine.reactive({ worldVisible: true });
        data.destroy = function() {
            conletStates.delete(conletId);
            JGConsole.notification("World View Removed!",
                { type: NotificationType.Warning, autoClose: 5000 });
        }
    }
}

declare global {
    interface Window {
        orgJGrapesConletsExampleHelloAlpine: HelloAlpineDataStore;
    }
}
const conletStates = new HelloAlpineDataStore();
window.orgJGrapesConletsExampleHelloAlpine = conletStates;

JGConsole.registerConletFunction(
    "org.jgrapes.webconlet.examples.helloalpine.HelloAlpineConlet",
    "setWorldVisible",
    function(conletId: string, visible: boolean) {
        const state = conletStates.get(conletId);
        if (state) {
            state.worldVisible = visible;
        }
    });
