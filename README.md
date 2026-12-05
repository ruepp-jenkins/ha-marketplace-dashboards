# Ruepp Dashboards

[Deutsch](README.de.md)

Dashboard cards for Home Assistant, shared by all Ruepp integrations. The user
interface is available in English and German.

## Installation

Requires Home Assistant 2026.11 or newer.

1. Open **Settings → Marketplace → Add from link**.
2. Enter `ruepp-jenkins/ha-marketplace-dashboards` and install **Ruepp Dashboards**.
3. Reload the browser.

## Cards

| Card | Purpose |
| --- | --- |
| `custom:ruepp-entity-card` | Shows one entity and opens its details |
| `custom:ruepp-blikvm-screen-card` | Live screen and KVM channel |
| `custom:ruepp-blikvm-info-card` | All status values of a BliKVM |
| `custom:ruepp-blikvm-control-card` | Screen, power, virtual media, Wake-on-LAN, text input |

```yaml
type: custom:ruepp-entity-card
entity: sun.sun
name: Sun # optional
```

## BliKVM cards

They need the [Ruepp BliKVM](https://github.com/ruepp-jenkins/ha-marketplace-integration-blikvm)
integration. Pick the device in the card editor:

```yaml
type: custom:ruepp-blikvm-control-card
device_id: <chosen in the editor>
```

Mouse and keyboard input is off until you press **Mouse and keyboard** on the card.

## Development

```bash
docker build --target check .   # format, lint, types, tests, build, validation
```

Add a card as `src/cards/ruepp-<name>-card.ts`, import it in `src/index.ts` and add
its texts to both files in `src/localize/`. To release, raise `version` in
`package.json`, update the changelog and merge to `master`.

## License

[MIT](LICENSE)
