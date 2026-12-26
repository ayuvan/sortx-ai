\<!DOCTYPE html>

\<html lang="en">

\<head>

    \<meta charset="UTF-8">

    \<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">

    \<title>Pointer Actions: Blend Mode & 8-Bit Lab\</title>

    \<script src="[https://cdn.tailwindcss.com](https://cdn.tailwindcss.com/)">\</script>

    \<link href="[https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Press+Start+2P&display=swap](https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700\&family=Press+Start+2P\&display=swap)" rel="stylesheet">

    \<style>

        \* {

            box-sizing: border-box;

            -webkit-tap-highlight-color: transparent;

        }



        html, body {

            margin: 0;

            padding: 0;

            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;

            background-color: #f8faf8;

            color: #0f172a;

            overflow-x: hidden;

            user-select: none;

            -webkit-user-select: none;

        }



        .font-pixel {

            font-family: 'Press Start 2P', monospace;

        }



        .tabular-nums {

            font-variant-numeric: tabular-nums;

        }



        /\* Hide default system cursor on fine-pointer desktop devices \*/

        @media (pointer: fine) {

            body, body \* {

                cursor: none !important;

            }

        }



        /\* Hide custom cursor elements on touch-only devices \*/

        @media (pointer: coarse) {

            #custom-cursor,

            #fx-layer {

                display: none !important;

            }

        }



        /\* Subtle editorial paper grid \*/

        .bg-grid-light {

            background-image:

                linear-gradient(to right, rgba(20, 83, 45, 0.045) 1px, transparent 1px),

                linear-gradient(to bottom, rgba(20, 83, 45, 0.045) 1px, transparent 1px);

            background-size: 28px 28px;

        }



        /\* FX layer for ripples, shockwaves, and floating pixel bursts \*/

        #fx-layer {

            position: fixed;

            inset: 0;

            pointer-events: none;

            z-index: 9998;

            overflow: hidden;

        }



        /\* Custom Cursor Root Container \*/

        #custom-cursor {

            position: fixed;

            top: 0;

            left: 0;

            pointer-events: none;

            z-index: 9999;

            opacity: 0;

            will-change: transform;

            transition: opacity 0.16s ease;

        }



        #custom-cursor.visible {

            opacity: 1;

        }



        /\* ============================================================

           MODE 1: BLEND MODE (DIFFERENCE)

           ============================================================ \*/

        #custom-cursor.mode-blend {

            mix-blend-mode: difference;

        }



        .blend-visual {

            position: relative;

            display: flex;

            align-items: center;

            justify-content: center;

            transform: translate(-50%, -50%);

        }



        .blend-dot {

            width: 20px;

            height: 20px;

            background-color: #ffffff;

            border-radius: 50%;

            transition:

                width 0.2s cubic-bezier(0.16, 1, 0.3, 1),

                height 0.2s cubic-bezier(0.16, 1, 0.3, 1),

                transform 0.12s cubic-bezier(0.16, 1, 0.3, 1),

                border-radius 0.2s ease;

        }



        /\* Radial SVG progress ring for Click & Hold in Blend Mode \*/

        .blend-ring {

            position: absolute;

            width: 72px;

            height: 72px;

            transform: rotate(-90deg);

            opacity: 0;

            transition: opacity 0.15s ease, transform 0.2s ease;

            pointer-events: none;

        }



        .blend-ring circle {

            fill: none;

            stroke: #ffffff;

            stroke-width: 3.5;

            stroke-linecap: round;

        }



        /\* Hover state \*/

        #custom-cursor.mode-blend.state-hover .blend-dot {

            width: 48px;

            height: 48px;

        }



        /\* Clicking / Pressing down \*/

        #custom-cursor.mode-blend.state-click .blend-dot {

            width: 14px;

            height: 14px;

            transform: scale(0.82);

        }



        /\* Holding / Charging \*/

        #custom-cursor.mode-blend.state-hold .blend-dot {

            width: 26px;

            height: 26px;

        }



        #custom-cursor.mode-blend.state-hold .blend-ring {

            opacity: 1;

        }



        /\* Double Tap flash \*/

        #custom-cursor.mode-blend.state-dbl .blend-dot {

            width: 56px;

            height: 56px;

        }



        /\* Hide the other mode's visuals \*/

        #custom-cursor.mode-blend .pixel-visual {

            display: none;

        }



        /\* ============================================================

           MODE 2: 8-BIT PIXELATED

           ============================================================ \*/

        #custom-cursor.mode-pixel {

            mix-blend-mode: normal;

        }



        #custom-cursor.mode-pixel .blend-visual {

            display: none;

        }



        .pixel-visual {

            position: relative;

            transform: translate(-50%, -50%);

            display: flex;

            align-items: center;

            justify-content: center;

        }



        /\* Chunky crosshair core \*/

        .pixel-crosshair {

            position: relative;

            width: 24px;

            height: 24px;

            transition: transform 0.08s steps(2);

        }



        .pixel-bar-h {

            position: absolute;

            top: 9px;

            left: 0;

            width: 24px;

            height: 6px;

            background: #22c55e;

            box-shadow: 0 0 0 2px #052e16, 3px 3px 0 0 #000000;

        }



        .pixel-bar-v {

            position: absolute;

            left: 9px;

            top: 0;

            width: 6px;

            height: 24px;

            background: #22c55e;

            box-shadow: 0 0 0 2px #052e16, 3px 3px 0 0 #000000;

        }



        .pixel-center {

            position: absolute;

            left: 9px;

            top: 9px;

            width: 6px;

            height: 6px;

            background: #ffffff;

            z-index: 2;

        }



        /\* Expanding pixel corner brackets on Hover \*/

        .pixel-brackets {

            position: absolute;

            width: 44px;

            height: 44px;

            opacity: 0;

            transform: scale(0.75);

            transition: opacity 0.08s steps(2), transform 0.1s steps(2);

            pointer-events: none;

        }



        .pixel-corner {

            position: absolute;

            width: 10px;

            height: 10px;

            border-color: #22c55e;

            border-style: solid;

            box-shadow: 2px 2px 0 #052e16;

        }

        .pc-tl { top: 0; left: 0; border-width: 4px 0 0 4px; }

        .pc-tr { top: 0; right: 0; border-width: 4px 4px 0 0; }

        .pc-bl { bottom: 0; left: 0; border-width: 0 0 4px 4px; }

        .pc-br { bottom: 0; right: 0; border-width: 0 4px 4px 0; }



        #custom-cursor.mode-pixel.state-hover .pixel-brackets {

            opacity: 1;

            transform: scale(1);

        }



        /\* Inverted flash on Click \*/

        #custom-cursor.mode-pixel.state-click .pixel-bar-h,

        #custom-cursor.mode-pixel.state-click .pixel-bar-v {

            background: #ffffff;

            box-shadow: 0 0 0 2px #000000;

        }

        #custom-cursor.mode-pixel.state-click .pixel-center {

            background: #000000;

        }

        #custom-cursor.mode-pixel.state-click .pixel-crosshair {

            transform: scale(0.85);

        }



        /\* Chunky horizontal stepped hold bar beside cursor \*/

        .pixel-hold-bar {

            position: absolute;

            left: 28px;

            top: 50%;

            transform: translateY(-50%);

            width: 68px;

            height: 16px;

            background: #052e16;

            border: 3px solid #000000;

            box-shadow: 3px 3px 0 #000000;

            padding: 2px;

            opacity: 0;

            pointer-events: none;

            transition: opacity 0.08s steps(2);

            display: flex;

            gap: 2px;

        }



        #custom-cursor.mode-pixel.state-hold .pixel-hold-bar {

            opacity: 1;

        }



        .pixel-hold-seg {

            flex: 1;

            height: 100%;

            background: rgba(255, 255, 255, 0.16);

        }

        .pixel-hold-seg.filled {

            background: #4ade80;

        }

        .pixel-hold-seg.filled.complete {

            background: #facc15;

        }



        /\* ============================================================

           FX RIPPLES & BURSTS

           ============================================================ \*/

        .fx-ripple-blend {

            position: fixed;

            border-radius: 50%;

            border: 3px solid #ffffff;

            mix-blend-mode: difference;

            transform: translate(-50%, -50%) scale(0.2);

            pointer-events: none;

            animation: blendRipple 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards;

        }



        @keyframes blendRipple {

            0% {

                width: 24px;

                height: 24px;

                opacity: 1;

                transform: translate(-50%, -50%) scale(0.6);

            }

            100% {

                width: 110px;

                height: 110px;

                opacity: 0;

                transform: translate(-50%, -50%) scale(1);

            }

        }



        .fx-ripple-blend-delayed {

            animation-delay: 0.09s;

            border-width: 2px;

        }



        /\* Floating 8-Bit text burst (+2x / CRIT!) \*/

        .fx-pixel-pop {

            position: fixed;

            font-family: 'Press Start 2P', monospace;

            font-size: 12px;

            color: #4ade80;

            text-shadow: 2px 2px 0 #052e16, -1px -1px 0 #000000;

            transform: translate(-50%, -50%);

            pointer-events: none;

            animation: pixelPop 0.65s steps(6) forwards;

            white-space: nowrap;

        }



        @keyframes pixelPop {

            0% {

                opacity: 1;

                transform: translate(-50%, -50%) scale(1);

            }

            100% {

                opacity: 0;

                transform: translate(-50%, -120px) scale(1.25);

            }

        }



        /\* Pixel flash block on single click \*/

        .fx-pixel-flash {

            position: fixed;

            width: 28px;

            height: 28px;

            border: 4px solid #ffffff;

            background: rgba(34, 197, 94, 0.35);

            box-shadow: 3px 3px 0 #000000;

            transform: translate(-50%, -50%);

            pointer-events: none;

            animation: pixelFlash 0.25s steps(3) forwards;

        }



        @keyframes pixelFlash {

            0% { opacity: 1; transform: translate(-50%, -50%) scale(0.7); }

            100% { opacity: 0; transform: translate(-50%, -50%) scale(1.65); }

        }



        /\* Card button press feedback \*/

        .tactile-btn:active {

            transform: scale(0.96);

        }



        /\* Double-tap card flash \*/

        .dbl-flash {

            animation: cardFlash 0.4s ease;

        }

        @keyframes cardFlash {

            0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7); }

            50% { box-shadow: 0 0 0 8px rgba(245, 158, 11, 0.25); }

            100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }

        }



        /\* Hold complete flash \*/

        .hold-success-flash {

            animation: holdGlow 0.55s ease;

        }

        @keyframes holdGlow {

            0% { background-color: #22c55e; color: #052e16; }

            100% { background-color: #14532d; color: #ffffff; }

        }

    \</style>

\</head>

\<body class="bg-grid-light min-h-screen flex flex-col">



    \<!-- Fixed FX Layer for ripples & pixel bursts -->

    \<div id="fx-layer">\</div>



    \<!-- Custom Adaptive Cursor -->

    \<div id="custom-cursor" class="mode-blend">

        \<!-- Blend Mode Visual -->

        \<div class="blend-visual">

            \<div class="blend-dot">\</div>

            \<svg class="blend-ring" viewBox="0 0 72 72">

                \<circle id="blend-progress-circle" cx="36" cy="36" r="30" stroke-dasharray="188.5" stroke-dashoffset="188.5">\</circle>

            \</svg>

        \</div>



        \<!-- 8-Bit Pixelated Visual -->

        \<div class="pixel-visual">

            \<div class="pixel-crosshair">

                \<div class="pixel-bar-h">\</div>

                \<div class="pixel-bar-v">\</div>

                \<div class="pixel-center">\</div>

            \</div>

            \<div class="pixel-brackets">

                \<div class="pixel-corner pc-tl">\</div>

                \<div class="pixel-corner pc-tr">\</div>

                \<div class="pixel-corner pc-bl">\</div>

                \<div class="pixel-corner pc-br">\</div>

            \</div>

            \<div class="pixel-hold-bar" id="pixel-hold-bar">

                \<div class="pixel-hold-seg">\</div>

                \<div class="pixel-hold-seg">\</div>

                \<div class="pixel-hold-seg">\</div>

                \<div class="pixel-hold-seg">\</div>

                \<div class="pixel-hold-seg">\</div>

            \</div>

        \</div>

    \</div>



    \<!-- Top Control Bar -->

    \<header class="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-emerald-950/10">

        \<div class="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">

            \<!-- Brand Title -->

            \<div class="flex items-center gap-3">

                \<div class="w-9 h-9 rounded-xl bg-[#14532D] text-white flex items-center justify-center font-bold text-sm shadow-sm">

                    PA

                \</div>

                \<div>

                    \<h1 class="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">

                        Pointer Actions: Blend Mode \&amp; 8-Bit Lab

                    \</h1>

                    \<p class="text-[11px] sm:text-xs text-slate-500">

                        Test hover, click, double-tap \&amp; click-and-hold across high-contrast surfaces

                    \</p>

                \</div>

            \</div>



            \<!-- Controls Row -->

            \<div class="flex flex-wrap items-center gap-2.5">

                \<!-- Cursor Mode Switch -->

                \<div class="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">

                    \<button id="btn-mode-blend" data-interactive="true"

                        class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#14532D] text-white shadow-sm transition">

                        Blend Mode

                    \</button>

                    \<button id="btn-mode-pixel" data-interactive="true"

                        class="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition">

                        8-Bit Pixelated

                    \</button>

                \</div>



                \<!-- Tracking Feel Switch -->

                \<div class="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">

                    \<button id="btn-track-lerp" data-interactive="true"

                        class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white text-slate-900 shadow-sm transition">

                        Smooth Lerp

                    \</button>

                    \<button id="btn-track-snap" data-interactive="true"

                        class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 transition">

                        Instant Snap

                    \</button>

                \</div>



                \<!-- Live Action Event Badge -->

                \<div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-900/15">

                    \<span id="status-dot" class="w-2 h-2 rounded-full bg-[#166534]">\</span>

                    \<span class="text-[11px] uppercase tracking-wider font-semibold text-emerald-900/60">Action\</span>

                    \<span id="live-action-badge" class="text-xs font-bold text-[#14532D] tabular-nums min-w-[78px]">Idle\</span>

                \</div>

            \</div>

        \</div>

    \</header>



    \<!-- Main 2x2 Interactive Playground Grid -->

    \<main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">

        \<div class="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">



            \<!-- 1. HOVER ZONE (Pure White surface with Forest Green & Amber swatches) -->

            \<section class="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col justify-between min-h-[270px]">

                \<div class="flex items-start justify-between gap-2">

                    \<div>

                        \<span class="inline-block text-[11px] font-bold uppercase tracking-wider text-[#14532D] bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-full">

                            1. Hover Zone

                        \</span>

                        \<h2 class="text-lg font-semibold text-slate-900 mt-2.5">

                            Inversion \&amp; Magnetic Hover

                        \</h2>

                        \<p class="text-xs text-slate-500 mt-1">

                            Sweep across color swatches and the button to inspect contrast inversion.

                        \</p>

                    \</div>

                \</div>



                \<div class="my-5 space-y-4">

                    \<!-- Color Swatches Row -->

                    \<div class="grid grid-cols-4 gap-2.5">

                        \<div data-interactive="true" class="h-11 rounded-xl bg-white border border-slate-300 flex items-center justify-center text-[10px] font-semibold text-slate-700">

                            White

                        \</div>

                        \<div data-interactive="true" class="h-11 rounded-xl bg-[#14532D] flex items-center justify-center text-[10px] font-semibold text-white">

                            Green

                        \</div>

                        \<div data-interactive="true" class="h-11 rounded-xl bg-[#0F172A] flex items-center justify-center text-[10px] font-semibold text-white">

                            Slate

                        \</div>

                        \<div data-interactive="true" class="h-11 rounded-xl bg-amber-500 flex items-center justify-center text-[10px] font-semibold text-slate-950">

                            Amber

                        \</div>

                    \</div>



                    \<!-- Hover Test Button & Text Card -->

                    \<div class="flex items-center gap-3">

                        \<button id="hover-demo-btn" data-interactive="true"

                            class="tactile-btn flex-1 py-3 px-4 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold transition shadow-sm">

                            Hover Target Button

                        \</button>

                        \<div data-interactive="true"

                            class="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">

                            Text Chip

                        \</div>

                    \</div>

                \</div>

            \</section>



            \<!-- 2. CLICK / TAP ZONE (Deep Forest Green surface) -->

            \<section class="rounded-2xl bg-[#14532D] border border-emerald-950/30 shadow-sm p-6 flex flex-col justify-between min-h-[270px] text-white">

                \<div class="flex items-start justify-between gap-2">

                    \<div>

                        \<span class="inline-block text-[11px] font-bold uppercase tracking-wider text-emerald-100 bg-white/10 border border-white/20 px-2.5 py-1 rounded-full">

                            2. Click / Tap Zone

                        \</span>

                        \<h2 class="text-lg font-semibold text-white mt-2.5">

                            Single Click Pulse

                        \</h2>

                        \<p class="text-xs text-emerald-100/75 mt-1">

                            Blend mode pulses inward with a shockwave; 8-bit flashes inverted pixels.

                        \</p>

                    \</div>

                    \<div class="text-right">

                        \<div class="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Clicks\</div>

                        \<div id="click-count" class="text-2xl font-bold tabular-nums leading-tight">0\</div>

                    \</div>

                \</div>



                \<div class="my-5">

                    \<button id="click-target-btn" data-interactive="true"

                        class="tactile-btn w-full py-5 rounded-xl bg-white text-[#14532D] font-bold text-base shadow-md hover:bg-emerald-50 transition flex items-center justify-center gap-2">

                        \<span>Click or Tap Me\</span>

                        \<span class="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-[#14532D]">+1\</span>

                    \</button>

                \</div>

            \</section>



            \<!-- 3. DOUBLE TAP ZONE (Dark Slate / Charcoal surface) -->

            \<section id="dbl-target-card" data-interactive="true"

                class="rounded-2xl bg-[#0F172A] border border-slate-700/80 shadow-sm p-6 flex flex-col justify-between min-h-[270px] text-white transition">

                \<div class="flex items-start justify-between gap-2">

                    \<div>

                        \<span class="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-300 bg-amber-400/10 border border-amber-400/30 px-2.5 py-1 rounded-full">

                            3. Double Tap Zone

                        \</span>

                        \<h2 class="text-lg font-semibold text-white mt-2.5">

                            Rapid Double-Click / Tap

                        \</h2>

                        \<p class="text-xs text-slate-400 mt-1">

                            Double-click anywhere on this card for a double-ripple or retro \<span class="text-emerald-400 font-semibold">+2x / CRIT!\</span> burst.

                        \</p>

                    \</div>

                    \<div class="text-right">

                        \<div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Combos\</div>

                        \<div id="dbl-count" class="text-2xl font-bold text-amber-400 tabular-nums leading-tight">0\</div>

                    \</div>

                \</div>



                \<div class="my-5 rounded-xl border border-dashed border-slate-600 bg-slate-800/60 py-6 px-4 text-center">

                    \<div id="dbl-feedback" class="text-sm font-semibold text-slate-200">

                        Double-click or double-tap inside this box

                    \</div>

                    \<div class="text-[11px] text-slate-400 mt-1">

                        Works with mouse double-click \&amp; rapid touch taps

                    \</div>

                \</div>

            \</section>



            \<!-- 4. CLICK & HOLD ZONE (Warm Light / Amber Accent contrast surface) -->

            \<section class="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col justify-between min-h-[270px]">

                \<div class="flex items-start justify-between gap-2">

                    \<div>

                        \<span class="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full">

                            4. Click \&amp; Hold Zone

                        \</span>

                        \<h2 class="text-lg font-semibold text-slate-900 mt-2.5">

                            Press \&amp; Hold Charge Meter

                        \</h2>

                        \<p class="text-xs text-slate-500 mt-1">

                            Hold for 1.0 second to fill the cursor's radial SVG ring or 8-bit stepped bar.

                        \</p>

                    \</div>

                    \<div class="text-right">

                        \<div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Charges\</div>

                        \<div id="hold-count" class="text-2xl font-bold text-[#14532D] tabular-nums leading-tight">0\</div>

                    \</div>

                \</div>



                \<div class="my-5 space-y-3">

                    \<button id="hold-target-btn" data-interactive="true"

                        class="w-full py-5 px-4 rounded-xl bg-[#14532D] text-white font-bold text-sm shadow-sm transition flex items-center justify-center relative overflow-hidden">

                        \<span id="hold-btn-label" class="relative z-10">Hold Down for 1 Second\</span>

                        \<div id="hold-btn-fill" class="absolute inset-y-0 left-0 bg-amber-500/90 w-0 pointer-events-none">\</div>

                    \</button>



                    \<!-- Inline Progress Readout -->

                    \<div class="flex items-center justify-between text-[11px] font-medium text-slate-500 px-0.5">

                        \<span id="hold-status-text">Ready to charge\</span>

                        \<span id="hold-pct" class="tabular-nums font-bold text-slate-800">0%\</span>

                    \</div>

                \</div>

            \</section>



        \</div>

    \</main>



    \<!-- Bottom Minimal Live Event Log Strip -->

    \<footer class="border-t border-slate-200 bg-white/95 backdrop-blur-sm">

        \<div class="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center gap-3">

            \<div class="flex items-center justify-between sm:justify-start gap-2.5 shrink-0">

                \<span class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Event Log\</span>

                \<button id="btn-clear-log" data-interactive="true"

                    class="text-[11px] font-semibold text-[#14532D] hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg transition">

                    Clear

                \</button>

            \</div>

            \<div id="event-log-list" class="flex items-center gap-2 overflow-x-auto text-xs pb-0.5">

                \<span class="text-slate-400 italic text-[11px]">Interact with any zone above to record pointer events...\</span>

            \</div>

        \</div>

    \</footer>



    \<script>

        (function () {

            // DOM References

            const cursorEl = document.getElementById('custom-cursor');

            const fxLayer = document.getElementById('fx-layer');

            const blendProgressCircle = document.getElementById('blend-progress-circle');

            const pixelHoldSegs = document.querySelectorAll('#pixel-hold-bar .pixel-hold-seg');



            const btnModeBlend = document.getElementById('btn-mode-blend');

            const btnModePixel = document.getElementById('btn-mode-pixel');

            const btnTrackLerp = document.getElementById('btn-track-lerp');

            const btnTrackSnap = document.getElementById('btn-track-snap');



            const liveActionBadge = document.getElementById('live-action-badge');

            const statusDot = document.getElementById('status-dot');

            const eventLogList = document.getElementById('event-log-list');

            const btnClearLog = document.getElementById('btn-clear-log');



            // Zone Elements

            const clickTargetBtn = document.getElementById('click-target-btn');

            const clickCountEl = document.getElementById('click-count');

            const dblTargetCard = document.getElementById('dbl-target-card');

            const dblCountEl = document.getElementById('dbl-count');

            const dblFeedbackEl = document.getElementById('dbl-feedback');

            const holdTargetBtn = document.getElementById('hold-target-btn');

            const holdBtnLabel = document.getElementById('hold-btn-label');

            const holdBtnFill = document.getElementById('hold-btn-fill');

            const holdStatusText = document.getElementById('hold-status-text');

            const holdPctEl = document.getElementById('hold-pct');

            const holdCountEl = document.getElementById('hold-count');



            const isFinePointer = window\.matchMedia('(pointer: fine)').matches;

            const RING_CIRCUMFERENCE = 2 \* Math.PI \* 30; // \~188.5

            const HOLD_DURATION_MS = 1000;



            const state = {

                mode: 'blend',      // 'blend' | 'pixel'

                smoothLerp: true,

                mouseX: window\.innerWidth / 2,

                mouseY: window\.innerHeight / 2,

                curX: window\.innerWidth / 2,

                curY: window\.innerHeight / 2,

                isHovering: false,

                isPressed: false,

                isHolding: false,

                holdStartTime: 0,

                holdCompleted: false,

                clickCount: 0,

                dblCount: 0,

                holdCount: 0,

                lastTapTime: 0,

                logs: []

            };



            // ============================================================

            // Helper UI Updates

            // ============================================================



            function setActionBadge(text, accentColor) {

                liveActionBadge.textContent = text;

                statusDot.style.backgroundColor = accentColor || '#166534';

            }



            function addLog(actionName) {

                const now = new Date();

                const time = now\.toTimeString().slice(0, 8);

                const modeLabel = state.mode === 'blend' ? 'Blend' : '8-Bit';



                state.logs.unshift({ time, modeLabel, actionName });

                if (state.logs.length > 8) state.logs.pop();



                eventLogList.innerHTML = state.logs.map(item => \`

                    \<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 shrink-0 text-[11px]">

                        \<span class="text-slate-400 tabular-nums">${item.time}\</span>

                        \<span class="font-semibold ${item.modeLabel === 'Blend' ? 'text-slate-800' : 'text-[#14532D]'}">${item.modeLabel}\</span>

                        \<span class="text-slate-600">${item.actionName}\</span>

                    \</span>

                \`).join('');

            }



            function spawnRipple(x, y, delayed = false) {

                if (!isFinePointer) return;

                const el = document.createElement('div');

                el.className = 'fx-ripple-blend' + (delayed ? ' fx-ripple-blend-delayed' : '');

                el.style.left = \`${x}px\`;

                el.style.top = \`${y}px\`;

                fxLayer.appendChild(el);

                setTimeout(() => el.remove(), 600);

            }



            function spawnPixelFlash(x, y) {

                if (!isFinePointer) return;

                const el = document.createElement('div');

                el.className = 'fx-pixel-flash';

                el.style.left = \`${x}px\`;

                el.style.top = \`${y}px\`;

                fxLayer.appendChild(el);

                setTimeout(() => el.remove(), 300);

            }



            function spawnPixelPop(x, y, text) {

                if (!isFinePointer) return;

                const el = document.createElement('div');

                el.className = 'fx-pixel-pop';

                el.textContent = text;

                el.style.left = \`${x}px\`;

                el.style.top = \`${y - 16}px\`;

                fxLayer.appendChild(el);

                setTimeout(() => el.remove(), 700);

            }



            function updateCursorClasses() {

                cursorEl.classList.toggle('mode-blend', state.mode === 'blend');

                cursorEl.classList.toggle('mode-pixel', state.mode === 'pixel');

                cursorEl.classList.toggle('state-hover', state.isHovering && !state.isHolding);

                cursorEl.classList.toggle('state-click', state.isPressed && !state.isHolding);

                cursorEl.classList.toggle('state-hold', state.isHolding);

            }



            function resetHoldVisuals() {

                state.isHolding = false;

                state.holdCompleted = false;

                holdBtnFill.style.width = '0%';

                holdBtnLabel.textContent = 'Hold Down for 1 Second';

                holdStatusText.textContent = 'Ready to charge';

                holdPctEl.textContent = '0%';



                blendProgressCircle.style.strokeDashoffset = RING_CIRCUMFERENCE;

                pixelHoldSegs.forEach(seg => {

                    seg.classList.remove('filled', 'complete');

                });

                updateCursorClasses();

            }



            // ============================================================

            // 60fps Animation Loop (Smooth Lerp + Hold Meter Progress)

            // ============================================================



            function tick(now) {

                if (isFinePointer) {

                    const factor = state.smoothLerp ? 0.16 : 1.0;

                    state.curX += (state.mouseX - state.curX) \* factor;

                    state.curY += (state.mouseY - state.curY) \* factor;

                    cursorEl.style.transform = \`translate3d(${state.curX}px, ${state.curY}px, 0)\`;

                }



                // Animate Hold Charge Ring / 8-Bit Bar

                if (state.isHolding && !state.holdCompleted) {

                    const elapsed = now - state.holdStartTime;

                    const pct = Math.min(1, elapsed / HOLD_DURATION_MS);

                    const pctInt = Math.round(pct \* 100);



                    holdBtnFill.style.width = \`${pctInt}%\`;

                    holdPctEl.textContent = \`${pctInt}%\`;

                    holdStatusText.textContent = 'Charging...';



                    // Blend mode radial SVG ring

                    const offset = RING_CIRCUMFERENCE \* (1 - pct);

                    blendProgressCircle.style.strokeDashoffset = offset;



                    // 8-Bit stepped horizontal bar (5 segments)

                    const filledCount = Math.ceil(pct \* pixelHoldSegs.length);

                    pixelHoldSegs.forEach((seg, idx) => {

                        seg.classList.toggle('filled', idx < filledCount);

                    });



                    if (pct >= 1) {

                        state.holdCompleted = true;

                        state.holdCount += 1;

                        holdCountEl.textContent = state.holdCount;

                        holdBtnLabel.textContent = 'Charge Complete!';

                        holdStatusText.textContent = 'Full charge reached!';

                        setActionBadge('Hold Complete', '#f59e0b');

                        addLog('Hold Complete');



                        pixelHoldSegs.forEach(seg => seg.classList.add('complete'));



                        if (state.mode === 'blend') {

                            spawnRipple(state.mouseX, state.mouseY, false);

                            spawnRipple(state.mouseX, state.mouseY, true);

                        } else {

                            spawnPixelPop(state.mouseX, state.mouseY, 'CHARGED!');

                        }



                        holdTargetBtn.classList.remove('hold-success-flash');

                        void holdTargetBtn.offsetWidth;

                        holdTargetBtn.classList.add('hold-success-flash');

                    }

                }



                requestAnimationFrame(tick);

            }



            // ============================================================

            // Event Listeners

            // ============================================================



            // Pointer Tracking

            window\.addEventListener('pointermove', (e) => {

                state.mouseX = e.clientX;

                state.mouseY = e.clientY;

                if (isFinePointer) cursorEl.classList.add('visible');

            }, { passive: true });



            document.addEventListener('mouseleave', () => {

                cursorEl.classList.remove('visible');

            });



            // Global hover detection on interactive targets

            document.addEventListener('pointerover', (e) => {

                if (e.target.closest('button, a, input, [data-interactive="true"]')) {

                    state.isHovering = true;

                    updateCursorClasses();

                    if (!state.isHolding) setActionBadge('Hover', '#166534');

                }

            });



            document.addEventListener('pointerout', (e) => {

                if (e.target.closest('button, a, input, [data-interactive="true"]')) {

                    state.isHovering = false;

                    updateCursorClasses();

                    if (!state.isHolding) setActionBadge('Idle', '#64748b');

                }

            });



            // Global single click visual feedback

            window\.addEventListener('pointerdown', (e) => {

                state.mouseX = e.clientX;

                state.mouseY = e.clientY;

                state.isPressed = true;

                updateCursorClasses();



                if (state.mode === 'blend') {

                    spawnRipple(e.clientX, e.clientY, false);

                } else {

                    spawnPixelFlash(e.clientX, e.clientY);

                }

            });



            window\.addEventListener('pointerup', () => {

                state.isPressed = false;

                if (state.isHolding) {

                    resetHoldVisuals();

                } else {

                    updateCursorClasses();

                }

            });



            // Mode Toggles

            btnModeBlend.addEventListener('click', () => {

                state.mode = 'blend';

                btnModeBlend.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#14532D] text-white shadow-sm transition';

                btnModePixel.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition';

                updateCursorClasses();

                addLog('Mode: Blend');

            });



            btnModePixel.addEventListener('click', () => {

                state.mode = 'pixel';

                btnModePixel.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#14532D] text-white shadow-sm transition';

                btnModeBlend.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition';

                updateCursorClasses();

                addLog('Mode: 8-Bit');

            });



            // Tracking Feel Toggles

            btnTrackLerp.addEventListener('click', () => {

                state.smoothLerp = true;

                btnTrackLerp.className = 'px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white text-slate-900 shadow-sm transition';

                btnTrackSnap.className = 'px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 transition';

            });



            btnTrackSnap.addEventListener('click', () => {

                state.smoothLerp = false;

                btnTrackSnap.className = 'px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white text-slate-900 shadow-sm transition';

                btnTrackLerp.className = 'px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 transition';

            });



            // 1. Hover Demo Button log

            document.getElementById('hover-demo-btn').addEventListener('pointerenter', () => {

                addLog('Hover Target');

            });



            // 2. Single Click Zone

            clickTargetBtn.addEventListener('click', () => {

                state.clickCount += 1;

                clickCountEl.textContent = state.clickCount;

                setActionBadge('Click', '#15803d');

                addLog('Single Click');

            });



            // 3. Double Tap Zone (works for mouse dblclick and rapid touch taps)

            function triggerDoubleTap(x, y) {

                state.dblCount += 1;

                dblCountEl.textContent = state.dblCount;

                dblFeedbackEl.textContent = state.mode === 'pixel' ? 'CRIT! +2x Double Tap!' : 'Double-Ripple Triggered!';

                setActionBadge('Double Tap', '#d97706');

                addLog('Double Tap');



                dblTargetCard.classList.remove('dbl-flash');

                void dblTargetCard.offsetWidth;

                dblTargetCard.classList.add('dbl-flash');



                cursorEl.classList.add('state-dbl');

                setTimeout(() => cursorEl.classList.remove('state-dbl'), 220);



                if (state.mode === 'blend') {

                    spawnRipple(x, y, false);

                    spawnRipple(x, y, true);

                } else {

                    spawnPixelPop(x, y, Math.random() > 0.5 ? '+2x' : 'CRIT!');

                }

            }



            dblTargetCard.addEventListener('dblclick', (e) => {

                triggerDoubleTap(e.clientX, e.clientY);

            });



            dblTargetCard.addEventListener('touchend', (e) => {

                const now = performance.now();

                if (now - state.lastTapTime < 300 && e.changedTouches.length > 0) {

                    const t = e.changedTouches[0];

                    triggerDoubleTap(t.clientX, t.clientY);

                    e.preventDefault();

                }

                state.lastTapTime = now;

            });



            // 4. Click & Hold Zone

            holdTargetBtn.addEventListener('pointerdown', (e) => {

                e.stopPropagation();

                state.isHolding = true;

                state.holdCompleted = false;

                state.holdStartTime = performance.now();

                holdBtnLabel.textContent = 'Keep Holding...';

                setActionBadge('Hold Charging', '#f59e0b');

                addLog('Hold Start');

                updateCursorClasses();

            });



            holdTargetBtn.addEventListener('pointerleave', () => {

                if (state.isHolding && !state.holdCompleted) {

                    resetHoldVisuals();

                    setActionBadge('Hold Canceled', '#64748b');

                }

            });



            // Clear Event Log

            btnClearLog.addEventListener('click', () => {

                state.logs = [];

                eventLogList.innerHTML = '\<span class="text-slate-400 italic text-[11px]">Log cleared. Interact with any zone above...\</span>';

            });



            // Start 60fps loop

            requestAnimationFrame(tick);

        })();

    \</script>

\</body>

\</html>