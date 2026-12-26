// Spotify brings its own React, but only some time after this file has loaded.
export let React;
export let h;
export let useState;
export let useEffect;
export let useRef;

const waiting = [];

// For components that need React to be made, not only to be drawn.
export const whenReact = (make) => waiting.push(make);

export function loadReact() {
    ({ React } = Spicetify);
    ({ useState, useEffect, useRef } = React);
    h = React.createElement;
    for (const make of waiting.splice(0)) make();
}
