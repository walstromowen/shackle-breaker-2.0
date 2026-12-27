/* Weather. In a fight it announces itself (battleMessage) and puts its status on everyone (appliedStatusId), put back each round on anyone who lost it
   (battleState.js reapplyWeather), then stays for the whole fight: its look
   (frontend/src/ui/battleWeather.js, by id: the backdrop tinted, the weather falling or blowing across the field) and `battleAmbience`, the
   sound looped under the fight (audioEffect if none). Clear skies have none of it. */
export const WeatherDefinitions = {
    CLEAR: {
        id: 'clear',
        name: 'Clear Skies',
        visualEffect: 'none',
        audioEffect: 'none', 
        durationRange: [1, 10]
    },
    RAIN: {
        id: 'rain',
        name: 'Rain',
        visualEffect: 'particle_rain',
        audioEffect: 'weatherRain', 
        durationRange: [8,20],
        appliedStatusId: 'wet',
        battleMessage: "A heavy rain begins to fall!" // ✅ NEW
    },
    /* A thunderstorm: rain (the same drops, a darker sky) with lightning. On the overworld lightning flashes every 10-35 seconds (only its light is seen) and its thunder follows,
       sooner and louder the closer it struck (WeatherRenderer.updateLightning, the flash in MapRenderer). In a fight it soaks everyone like rain
       (wet: weaker to lightning). Only a biome that lists 'thunderstorm' in its allowedWeather can roll it (the plains). */
    THUNDERSTORM: {
        id: 'thunderstorm',
        name: 'Thunderstorm',
        visualEffect: 'particle_rain',
        audioEffect: 'weatherRain',
        durationRange: [4, 10],
        appliedStatusId: 'wet',
        battleMessage: "Thunder rolls overhead as a storm breaks!"
    },
    /* A dry thunderstorm (the Glass Glacier, where it never ends): the storm's dark sky, lightning and thunder over a hard cold wind, and not a drop of
       rain, so nobody is wet in a fight in it. There its lightning also strikes the ground about the party (frontend groundLightning.js). */
    DRY_THUNDERSTORM: {
        id: 'dry_thunderstorm',
        name: 'Dry Thunderstorm',
        visualEffect: 'none',
        audioEffect: 'battlefieldWind',
        battleAmbience: 'battlefieldWind',
        durationRange: [4, 10],
        battleMessage: "Lightning splits a sky with no rain in it!"
    },
    FOG: {
        id: 'fog',
        name: 'Dense Fog',
        visualEffect: 'overlay_fog',
        audioEffect: 'weatherFog', 
        durationRange: [8, 12],
        appliedStatusId: 'fogbound',   // ranged attacks lose accuracy (statusEffectDefinitions.js) ...
        appliedStatusCharges: 99,      // ... for the whole fight
        battleMessage: "A thick fog rolls onto the battlefield!" // ✅ NEW
    },
    SANDSTORM: {
        id: 'sandstorm',
        name: 'Sandstorm',
        visualEffect: 'particle_sand',
        audioEffect: 'weatherFog',
        durationRange: [10,20],
        battleAmbience: 'battlefieldWind',   // the wind howling over the field
        appliedStatusId: 'sandblasted',   // ranged attacks lose accuracy; wind and earth hit harder
        appliedStatusCharges: 99,
        battleMessage: "A blinding sandstorm whips up around you!" // ✅ NEW
    },
    /* Wind-driven snow that whites out the screen: everyone in a fight is slowed and ice hits harder (status 'snowbound', see statusEffectDefinitions.js).
       Only a biome that lists 'blizzard' in its allowedWeather can roll it (the snowy mountains); its odds are in WEATHER_WEIGHTS (timeSystem.js).
       audioEffect is the fog loop until there is a wind loop: register e.g. weatherBlizzard in main.js and put its key here. */
    BLIZZARD: {
        id: 'blizzard',
        name: 'Blizzard',
        visualEffect: 'particle_blizzard',
        audioEffect: 'weatherFog',
        battleAmbience: 'snowWind',
        durationRange: [6, 14],
        appliedStatusId: 'snowbound',
        appliedStatusCharges: 99,
        battleMessage: "A howling blizzard sweeps across the battlefield!"
    }
};
