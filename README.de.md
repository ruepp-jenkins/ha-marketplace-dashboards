# Ruepp Dashboards

[English](README.md)

Dashboard-Karten für Home Assistant, gemeinsam genutzt von allen
Ruepp-Integrationen. Die Oberfläche gibt es auf Englisch und Deutsch.

## Installation

Benötigt Home Assistant 2026.11 oder neuer.

1. **Einstellungen → Marketplace → Aus Link hinzufügen** öffnen.
2. `ruepp-jenkins/ha-marketplace-dashboards` eingeben und **Ruepp Dashboards** installieren.
3. Browser neu laden.

## Karten

| Karte | Zweck |
| --- | --- |
| `custom:ruepp-entity-card` | Zeigt eine Entität und öffnet deren Details |
| `custom:ruepp-blikvm-screen-card` | Live-Bild und KVM-Kanal |
| `custom:ruepp-blikvm-info-card` | Alle Statuswerte eines BliKVM |
| `custom:ruepp-blikvm-control-card` | Bild, Strom, virtuelle Medien, Wake-on-LAN, Texteingabe |

```yaml
type: custom:ruepp-entity-card
entity: sun.sun
name: Sonne # optional
```

## BliKVM-Karten

Sie benötigen die Integration
[Ruepp BliKVM](https://github.com/ruepp-jenkins/ha-marketplace-integration-blikvm).
Das Gerät wird im Karteneditor ausgewählt. Maus- und Tastatureingaben sind aus, bis du
auf der Karte **Maus und Tastatur** drückst.

## Lizenz

[MIT](LICENSE)
