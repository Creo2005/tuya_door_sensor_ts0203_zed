# <a id="Top">230V Presence Sensor (Zigbee, CR2032)</a>

**English** | [Українська](README.uk.md)

A battery-powered Zigbee sensor that reports whether there is **230 V on a line**. It is useful for power-outage notifications, for switching loads (a boiler, for example) only when the mains are present, and so on.

It is built from two cheap ready-made boards:

- a **Tuya ZY-ZD03-ZTU V1.2** door/window sensor board (Tuya **ZTU** module, Telink **TLSR8258**, CR2032 battery);
- a **"1-channel 220V AC optocoupler" module** (EL817 optocoupler, MB6M bridge, 150 kΩ / 1 W dropper resistor).

The sensor runs its own firmware from this repository and appears in Zigbee2MQTT as **Creo-DIY `ZTU-230V-PRESENCE`, "230V Presence Sensor"**.

> This repository is a fork of [slacky1965/tuya_door_sensor_ts0203_zed](https://github.com/slacky1965/tuya_door_sensor_ts0203_zed), custom firmware for Tuya TS0203 door sensors. Many thanks to the author. The original description (in Russian) is in [README_original.md](README_original.md).

<img src="doc/presence_230v/din_holder_assembled.jpg" width="40%"/> <img src="doc/presence_230v/assembly.jpg" width="55%"/>

---

> [!CAUTION]
> **The optocoupler module is connected directly to 230 V mains. This is dangerous to life.** Do all soldering only with the module disconnected from the mains. The Zigbee board, the battery and the wires to them are galvanically isolated from the mains only by the optocoupler, so never touch anything while 230 V is connected. You do everything at your own risk.

## Contents

- [What the sensor does](#what-it-does)
- [Parts](#parts)
- [Optocoupler module: what to change](#module-mod)
- [Zigbee board: what to change](#board-mod)
- [Wiring](#wiring)
- [Firmware: first flashing (by wire)](#flash-wire)
- [Firmware: updates (OTA)](#flash-ota)
- [Zigbee2MQTT](#z2m)
- [Button and LED](#button-led)
- [DIN-rail holder (3D printing)](#din)
- [Building the firmware](#build)
- [Changelog](#changelog)

## <a id="what-it-does">What the sensor does</a>

- Reports the presence of 230 V (`mains_230v`: `Є` = present, `Немає` = absent) **immediately** when the state changes. The chip wakes up on any level change of the input.
- Re-sends the current state every **30 minutes**, so that a lost message does not leave a wrong state in Home Assistant for long.
- Reports battery voltage and percentage.
- Draws very little current: the optocoupler output uses the chip's internal **1 MΩ pull-up** (about 3 µA while 230 V is present). The external 47 kΩ resistor and the power wire to the module are not needed.
- Keeps working down to **2.0 V** on the battery (the Telink SDK default cut-off is 2.2 V).
- Supports firmware updates over the air (OTA) from Zigbee2MQTT.
- Nothing else: no On/Off binding, groups or scenes (they are in the original door-sensor firmware, but a presence sensor does not need them).

## <a id="parts">Parts</a>

| Part | Notes |
|---|---|
| Tuya door sensor on the **ZY-ZD03-ZTU V1.2** board | Must have the **ZTU** module. Other boards may have different GPIOs. |
| "1-channel 220V AC optocoupler" module | Schematic below. |
| 10 kΩ resistor, 0.25 W | Added to the module. |
| CR2032 battery | |
| Two thin wires | Module → Zigbee board. |
| USB-UART adapter (3.3 V) and a 1 kΩ resistor | Only for the first flashing. |
| DIN-rail holder (optional) | 3D-printed, see [below](#din). |

## <a id="module-mod">Optocoupler module: what to change</a>

Original module schematic (R2 47 kΩ is the output pull-up, LED1 is the green indicator):

<img src="doc/presence_230v/optocoupler_module_schematic_original.png" width="80%"/>

Modified module:

<img src="doc/presence_230v/optocoupler_module_modified.jpg" width="70%"/>

1. **Add a 10 kΩ resistor across the rectifier output** (in parallel with C1 100 µF and the 5.1 V zener Z1). Without it, C1 keeps the optocoupler on for a while after the power goes off, and the "no 230 V" report can be delayed by minutes. With it, C1 discharges in a fraction of a second. The resistor is on the mains side, so it does not drain the battery.
2. **Remove R2 (47 kΩ, marked "47K" near VCC).** It is the output pull-up. While 230 V is present it draws about 64 µA from the CR2032 continuously, which empties the battery within months. The firmware uses the chip's internal pull-up instead.
3. **Leave the module's VCC pin unconnected.**
4. **LED1 (green) is optional.** It is in series with the optocoupler LED, so **do not just remove it**: that would break the circuit. If its light bothers you, cover it with black paint (as in the photo) or replace it with a wire jumper. It is powered from the mains, so it does not affect the battery.

## <a id="board-mod">Zigbee board: what to change</a>

<img src="doc/presence_230v/zigbee_board_wiring.jpg" width="45%"/>

1. **Remove the Hall sensor U3.** The module output takes its place.
2. **LED D1 is optional.** It blinks briefly on every state change and on button presses. Remove it if you do not need it (as in the photo below); this also saves a little battery. If you want to see that the sensor is working, leave it. The firmware works either way.

<img src="doc/presence_230v/zigbee_board_led_d1_removed.jpg" width="45%"/>

## <a id="wiring">Wiring</a>

| Optocoupler module | Zigbee board |
|---|---|
| **OUT** | **pin 2 of the ZTU module (PD7)**, soldered straight to the module pad (white wire in the photos) |
| **GND** | **GND** of the board (black wire, GND1 pad) |
| VCC | not connected |

<img src="doc/presence_230v/assembly.jpg" width="80%"/>

Logic: 230 V present → optocoupler on → PD7 = 0 → `mains_230v: Є`. No 230 V → optocoupler off → the internal pull-up gives PD7 = 1 → `mains_230v: Немає`.

## <a id="flash-wire">Firmware: first flashing (by wire)</a>

The stock Tuya firmware cannot be replaced over the air, so the first time you flash the chip by wire, through its **SWS** pin, with an ordinary **USB-UART adapter (3.3 V)**. This uses the [TlsrComProg825x](https://github.com/pvvx/TlsrComProg825x) utility by pvvx (Python + pyserial; `floader.bin` is in the same repository).

The firmware file `ztu_230v_presence_V*.bin` is in [Releases](https://github.com/Creo2005/tuya_door_sensor_ts0203_zed/releases).

The board has a 5-pad header **J1** on the battery side (GND, RST, RX, TX, VBAT). Two more wires go straight to the ZTU module: **pin 4 = SWS** and **pin 6 = PA0** (pins are counted on the left row from the top, antenna up).

<img src="doc/presence_230v/zigbee_board_j1.jpg" width="35%"/>

**Connection** (this is how the author's sensor was flashed, with a CH340G adapter):

| USB-UART adapter | Board |
|---|---|
| RXD | **J1 TX** and **ZTU pin 4 (SWS)** |
| TXD | **ZTU pin 6 (PA0)** |
| 1 kΩ resistor between the adapter's **TXD and RXD** | |
| RTS | J1 RST |
| 3V3 | J1 VBAT |
| GND | J1 GND |
| 5V, CTS | not connected |

J1 RX stays free. **Remove the battery** while the adapter is connected.

Why PA0: the utility first wakes the chip through SWS and loads a small loader (`floader.bin`) into it. The loader then receives commands on PA0 and answers on PB1 (J1 TX). PA0 is not on J1, so it needs its own wire.

The commands below are exactly those used for the author's sensor (`COM4` is the adapter's port). The utility resets the chip through RTS by itself.

1. Make a backup of the whole flash (keep it: it is the only way back to the stock firmware):

   ```
   python TlsrComProg.py -p COM4 rf 0 0x80000 backup_512k.bin
   ```

2. Erase the stock firmware and its settings, from the beginning up to `0x76000`:

   ```
   python TlsrComProg.py -p COM4 es 0 0x76000
   ```

3. Erase the upper settings area, from `0x78000` to the end:

   ```
   python TlsrComProg.py -p COM4 es 0x78000 0x8000
   ```

   The sectors `0x76000` and `0x77000` (MAC address and RF calibration) are left untouched.

4. Write the firmware:

   ```
   python TlsrComProg.py -p COM4 we 0 ztu_230v_presence_V1.0.07.bin
   ```

5. Disconnect the adapter, insert the battery and pair the sensor (hold the button for 5 s).

Notes on a CH340 adapter under Windows:

- The line `Warning: Wrong RX-TX connection?` may appear on every run. If the chip and flash are detected after it (`ChipID: 0x5562`, `Flash JEDEC ID: c86013, Size: 512 kbytes`), everything is fine.
- With the original script the author got `Error: Check connection to the module!` until the serial timeouts were made longer (`serialPort.timeout = 0.2`) and `serialPort.flush()` was added before the echo check and after `cpu go Start`.
- Reading the whole flash back for verification sometimes stops with `Error Read Flash data` at random addresses. This is a read problem of the adapter, not a write error.

> [!WARNING]
> Do not use `ea` (erase all): it also erases the MAC address and calibration data at `0x76000`–`0x77FFF`.

## <a id="flash-ota">Firmware: updates (OTA)</a>

When the sensor already runs this firmware, new versions are installed from Zigbee2MQTT, without wires and without opening the case:

1. Download `*.zigbee` from [Releases](https://github.com/Creo2005/tuya_door_sensor_ts0203_zed/releases).
2. In Zigbee2MQTT open the **OTA** page (or the device page) and press the **cloud with an up arrow** next to the sensor.
3. **Source** → **Custom firmware**, then **Choose file** and select the `.zigbee` file. Z2M shows the version from the file (for example `App: 1.0 build 7`).
4. Press the **red update button**. You do not need to press the sensor's button: it polls the coordinator every few seconds and picks up the update by itself.
5. The update takes 30–60 minutes (the sensor sleeps between small data blocks). Do not switch the 230 V off and do not restart Z2M meanwhile. At the end the sensor reboots with the new version.

## <a id="z2m">Zigbee2MQTT</a>

The sensor needs the external converter [`zigbee2mqtt/ztu-230v-presence.mjs`](zigbee2mqtt/ztu-230v-presence.mjs) (it also sets the device name and icon).

1. Copy the file into the `external_converters` folder next to the Z2M `configuration.yaml` (with the Home Assistant add-on: `/config/zigbee2mqtt/external_converters/`). Keep the `.mjs` extension.
2. Restart Zigbee2MQTT.
3. Pair the sensor (hold the button for 5 s). It appears as **Creo-DIY ZTU-230V-PRESENCE**.

Exposed entities:

| Entity | Values |
|---|---|
| `mains_230v` | `Є` (230 V present) / `Немає` (no 230 V). In Home Assistant this is a `binary_sensor`: `on` = present. |
| `battery` | % |
| `voltage` | battery voltage, mV |
| `linkquality` | added by Z2M |

The state values are in Ukrainian. To use other words, change the two strings `"Є"` and `"Немає"` in the converter (they occur twice: in `convert` and in `exposes`).

If the sensor was paired before with the stock firmware or another converter, remove it in Z2M and pair it again, so that Z2M re-reads its model.

## <a id="button-led">Button and LED</a>

| Action | Result |
|---|---|
| Short press | Sends the current 230 V state immediately and stays awake for 20 s. If the sensor has lost the network, it tries to rejoin. |
| Hold for 5 s | Leaves the network and starts pairing (factory reset). |

The LED D1 (if you kept it) blinks briefly on every state change and button press, blinks while pairing, and lights for 3 s after joining the network.

## <a id="din">DIN-rail holder (3D printing)</a>

The [`CAD`](CAD) folder contains my holder for mounting both boards on a 35 mm DIN rail in an electrical panel:

- [`CAD/din-rail-tie1.f3d`](CAD/din-rail-tie1.f3d): Fusion 360 source;
- [`CAD/din-rail-zip-tie-anchor.step`](CAD/din-rail-zip-tie-anchor.step): STEP for any CAD program.

The optocoupler module is fixed with screws; the Zigbee board sits in the pocket next to it. The holder snaps onto the rail with the printed spring latch.

<img src="doc/presence_230v/din_holder_front.jpg" width="30%"/> <img src="doc/presence_230v/din_holder_back.jpg" width="30%"/> <img src="doc/presence_230v/din_holder_assembled.jpg" width="30%"/>

## <a id="build">Building the firmware</a>

The build is the same as in the original project (Telink TC32 toolchain), with the model `_model_5`:

```
make PROJECT_MODEL=_model_5 DEBUG="-DUART_PRINTF_MODE=OFF"
```

On Windows: `win_make.cmd`. The result is in `bin/`: the `.bin` for wire flashing and the `.zigbee` for OTA.

The 230 V sensor code is enabled by `-DPRESENCE_230V=1` (set in the `makefile` for `_model_5`); the battery cut-off is set by `-DBATTERY_SAFETY_THRESHOLD=2000` (mV).

## <a id="changelog">Changelog</a>

- **1.0.07**
  - Battery cut-off lowered from 2.2 V to 2.0 V.
- **1.0.06** (first ZTU-230V-PRESENCE version)
  - New model `model_5` for the ZY-ZD03-ZTU V1.2 board.
  - Own device name and Zigbee2MQTT converter; On/Off binding, groups and scenes removed.
  - Internal 1 MΩ pull-up on the input.
  - The state is re-sent every 30 minutes.

[Back to top](#Top)
