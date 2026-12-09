import * as exposes from "zigbee-herdsman-converters/lib/exposes";
import * as m from "zigbee-herdsman-converters/lib/modernExtend";

const e = exposes.presets;
const ea = exposes.access;

// Device icon: wall socket with a lightning bolt
const ICON_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' +
    '<circle cx="100" cy="100" r="82" fill="#f4f4f2" stroke="#c9c9c4" stroke-width="4"/>' +
    '<circle cx="100" cy="100" r="58" fill="#e6e6e2"/>' +
    '<circle cx="70" cy="100" r="9" fill="#5a5a56"/>' +
    '<circle cx="130" cy="100" r="9" fill="#5a5a56"/>' +
    '<path d="M110 46 L80 100 H101 L92 154 L126 94 H105 L118 46 Z" fill="#f5b400" stroke="#c98a00" stroke-width="3" stroke-linejoin="round"/>' +
    "</svg>";

// 230V presence: the firmware reports the optocoupler output as IAS zone alarm_1.
// alarm_1 = 1 -> optocoupler off -> no 230V; alarm_1 = 0 -> 230V present.
const fzLocal = {
    mains_230v: {
        cluster: "ssIasZone",
        type: ["commandStatusChangeNotification", "attributeReport", "readResponse"],
        convert: (model, msg, publish, options, meta) => {
            const zoneStatus = msg.type === "commandStatusChangeNotification" ? msg.data.zonestatus : msg.data.zoneStatus;
            if (zoneStatus === undefined) return;
            return {mains_230v: (zoneStatus & 1) === 0 ? "Є" : "Немає"};
        },
    },
};

export default {
    zigbeeModel: ["ZTU-230V-PRESENCE"],
    model: "ZTU-230V-PRESENCE",
    vendor: "Creo-DIY",
    description: "230V Presence Sensor",
    icon: `data:image/svg+xml;base64,${Buffer.from(ICON_SVG).toString("base64")}`,
    fromZigbee: [fzLocal.mains_230v],
    toZigbee: [],
    exposes: [e.binary("mains_230v", ea.STATE, "Є", "Немає").withLabel("230V presence").withDescription("Is there 230V on the line")],
    extend: [
        m.battery({
            voltage: true,
            voltageReporting: true,
            percentageReportingConfig: {min: 3600, max: 0, change: 0},
            voltageReportingConfig: {min: 3600, max: 0, change: 0},
        }),
    ],
    ota: true,
    meta: {},
};
