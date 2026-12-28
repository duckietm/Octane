export const WIRED_THEME_NAMES = ['dark', 'midnight', 'twilight', 'forest', 'rose', 'frost', 'crimson', 'holidays'] as const;

/** The colour themes of the Illumina wired window. "holidays" is midnight with the animated winter header. */
export type WiredThemeName = (typeof WIRED_THEME_NAMES)[number];

export interface WiredThemeColors {
    /** Light text on dark; the etched highlights of the light look are left out then. */
    dark: boolean;
    /** The frame and everything behind the sections. */
    body: string;
    /** Behind the advanced settings. */
    base: string;
    ruler: string;
    rulerLight: string;
    /** Hints and descriptions. */
    soft: string;
    /** The box name in the header. */
    title: string;
    /** Running text. */
    ink: string;
    field: string;
    arrow: string;
    /** Placeholder and disabled text. */
    muted: string;
    line: string;
    /** Buttons at rest. */
    button: string;
    hover: string;
    selected: string;
    /** Checked marks and the filled part of a slider. */
    glow: string;
    menu: string;
    menuHover: string;
    menuEdge: string;
    /** The row under the pointer in an open dropdown list. */
    listHover: string;
    panel: string;
    panelEdge: string;
    /** Behind the header art. */
    banner: string;
    /** Every first and every second row of an open list, and their text. */
    stripe: string;
    row: string;
    rowText: string;
    /** Under a tab at rest. */
    shadow: string;
}

const MIDNIGHT: WiredThemeColors = {
    dark: true,
    body: '#223449',
    base: '#122132',
    ruler: '#09121d',
    rulerLight: '#49596c',
    soft: '#c6ceda',
    title: '#a4acb7',
    ink: '#f0f6ff',
    field: '#162537',
    arrow: '#cad2dc',
    muted: '#bac2cd',
    line: '#485565',
    button: '#304860',
    hover: '#354557',
    selected: '#176273',
    glow: '#62d9de',
    menu: '#162537',
    menuHover: '#354557',
    menuEdge: '#485565',
    listHover: '#354557',
    panel: '#172638',
    panelEdge: '#060d17',
    banner: '#111d2c',
    stripe: '#1e2f43',
    row: '#162537',
    rowText: '#f0f6ff',
    shadow: '#0e1927'
};

export const WIRED_THEMES: Readonly<Record<WiredThemeName, WiredThemeColors>> = {
    dark: {
        dark: true,
        body: '#323232',
        base: '#1c1c1c',
        ruler: '#080808',
        rulerLight: '#525252',
        soft: '#c8c8c8',
        title: '#b6b6b6',
        ink: '#f2f2f2',
        field: '#242424',
        arrow: '#cecece',
        muted: '#bebebe',
        line: '#505050',
        button: '#303030',
        hover: '#414141',
        selected: '#16555b',
        glow: '#58c6ca',
        menu: '#222222',
        menuHover: '#444444',
        menuEdge: '#545454',
        listHover: '#414141',
        panel: '#252525',
        panelEdge: '#050505',
        banner: '#1a1a1a',
        stripe: '#2d2d2d',
        row: '#242424',
        rowText: '#f2f2f2',
        shadow: '#151515'
    },
    midnight: MIDNIGHT,
    twilight: {
        dark: true,
        body: '#48385f',
        base: '#31253f',
        ruler: '#1c142a',
        rulerLight: '#6b5c7d',
        soft: '#dacfde',
        title: '#b7acbd',
        ink: '#fff5ff',
        field: '#302441',
        arrow: '#dbd1de',
        muted: '#cbc1d0',
        line: '#60546d',
        button: '#604b7b',
        hover: '#544666',
        selected: '#765295',
        glow: '#d7afff',
        menu: '#302441',
        menuHover: '#544666',
        menuEdge: '#60546d',
        listHover: '#544666',
        panel: '#322543',
        panelEdge: '#160f23',
        banner: '#2d213f',
        stripe: '#403255',
        row: '#302441',
        rowText: '#fff5ff',
        shadow: '#231a32'
    },
    forest: {
        dark: true,
        body: '#234439',
        base: '#132d25',
        ruler: '#091c15',
        rulerLight: '#4a685c',
        soft: '#c6d9cc',
        title: '#a3b6ac',
        ink: '#f0fff2',
        field: '#132e27',
        arrow: '#cadbcf',
        muted: '#b9cbbf',
        line: '#465e56',
        button: '#335b49',
        hover: '#345147',
        selected: '#226b53',
        glow: '#8ae5b1',
        menu: '#132e27',
        menuHover: '#345147',
        menuEdge: '#465e56',
        listHover: '#345147',
        panel: '#143028',
        panelEdge: '#061710',
        banner: '#102b25',
        stripe: '#1e3d33',
        row: '#132e27',
        rowText: '#f0fff2',
        shadow: '#0c221c'
    },
    rose: {
        dark: false,
        body: '#ffedf4',
        base: '#fcdeeb',
        ruler: '#c898ab',
        rulerLight: '#fff7fa',
        soft: '#50464b',
        title: '#594c52',
        ink: '#231d20',
        field: '#fffdfe',
        arrow: '#a57689',
        muted: '#75656d',
        line: '#feeaf2',
        button: '#fffafc',
        hover: '#fef2f7',
        selected: '#f8b8d2',
        glow: '#c67196',
        menu: '#fffdfe',
        menuHover: '#fef2f7',
        menuEdge: '#feeaf2',
        listHover: '#fef0f6',
        panel: '#ffedf4',
        panelEdge: '#b68598',
        banner: '#ffd2e2',
        stripe: '#fef2f7',
        row: '#fffafc',
        rowText: '#30282c',
        shadow: '#feeaf2'
    },
    frost: {
        dark: false,
        body: '#eff9ff',
        base: '#dfedf7',
        ruler: '#97b3c3',
        rulerLight: '#f8fcff',
        soft: '#414b52',
        title: '#45525c',
        ink: '#192127',
        field: '#ffffff',
        arrow: '#748fa1',
        muted: '#606d77',
        line: '#ecf7fd',
        button: '#fbfdfe',
        hover: '#f4f9fc',
        selected: '#b5e3f7',
        glow: '#569fc3',
        menu: '#ffffff',
        menuHover: '#f4f9fc',
        menuEdge: '#ecf7fd',
        listHover: '#f2f8fc',
        panel: '#eff9ff',
        panelEdge: '#83a0b1',
        banner: '#d1eaf5',
        stripe: '#f4f9fc',
        row: '#fbfdfe',
        rowText: '#253039',
        shadow: '#ecf7fd'
    },
    crimson: {
        dark: true,
        body: '#70232c',
        base: '#47141b',
        ruler: '#290a0f',
        rulerLight: '#8b4a50',
        soft: '#e2c8c5',
        title: '#bea4a3',
        ink: '#fff2ec',
        field: '#39141b',
        arrow: '#ddccc8',
        muted: '#cebab8',
        line: '#67474b',
        button: '#983541',
        hover: '#6b353c',
        selected: '#b52236',
        glow: '#ff978a',
        menu: '#39141b',
        menuHover: '#6b353c',
        menuEdge: '#67474b',
        listHover: '#6b353c',
        panel: '#3d151c',
        panelEdge: '#1f070b',
        banner: '#420f18',
        stripe: '#5e1e27',
        row: '#39141b',
        rowText: '#fff2ec',
        shadow: '#2c0e13'
    },
    holidays: MIDNIGHT
};

export const isWiredTheme = (value: string): value is WiredThemeName => (WIRED_THEME_NAMES as readonly string[]).includes(value);

/** The theme's colours as the variables WiredThemes.css reads: `--wired-theme-menu-hover`. */
export const wiredThemeVariables = (name: WiredThemeName): Record<string, string> => {
    const { dark: _dark, ...colors } = WIRED_THEMES[name];

    return Object.fromEntries(
        Object.entries(colors).map(([key, color]) => [`--wired-theme-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`, color])
    );
};

/** The class that brings the theme's pictures: `octane-wired--theme-rose`, with `octane-wired--dark` on a dark one. */
export const wiredThemeClassName = (name: WiredThemeName): string => `octane-wired--theme-${name}${WIRED_THEMES[name].dark ? ' octane-wired--dark' : ''}`;
