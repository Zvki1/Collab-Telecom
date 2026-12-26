# Appels vocaux et vidéo : spécification

Fonctionnalité d'appels 1-à-1 (audio, puis vidéo) dans Collab-Telecom.
Ce document est la référence : toute décision qui change doit être mise à jour ici.

## Périmètre

- Appels **1-à-1** uniquement. Pas d'appels de groupe (cela demanderait un serveur média, SFU).
- On ne peut appeler que ses **amis** (`User.freinds`). Le serveur le vérifie.
- Les appels doivent marcher **sur Internet** (réseaux différents, 4G ↔ Wi-Fi).
- On ne reçoit un appel que si l'appli est **ouverte** (onglet ou PWA). Pas de push quand l'appli est fermée.

## Vocabulaire

| Terme | Sens |
|---|---|
| **Appelant** | L'utilisateur qui lance l'appel |
| **Appelé** | L'utilisateur qui reçoit l'appel |
| **Signalisation** | Les messages socket.io qui organisent l'appel (inviter, accepter, échanger offre/réponse/ICE). Le son ne passe jamais par là. |
| **Média** | Le flux audio/vidéo, qui va directement de navigateur à navigateur (WebRTC) ou via TURN |
| **STUN** | Serveur qui indique à un navigateur son adresse publique |
| **TURN** | Serveur relais utilisé quand la connexion directe est impossible |
| **Renégociation** | Nouvel échange offre/réponse en cours d'appel, par exemple pour ajouter la caméra |

## Cycle de vie d'un appel

Le **serveur fait foi** : il garde en mémoire les appels actifs et décide des transitions.

```
            invite                accept
 (aucun) ─────────► ringing ─────────────► active ──── hangup ───► ended (terminé)
                      │                      │
                      ├─ reject ───────────► ended (refusé)
                      ├─ cancel (appelant) ─► ended (manqué)
                      ├─ 30 s sans réponse ─► ended (manqué)
                      └─ appelé occupé ─────► ended (manqué), « occupé » côté appelant
                                             │
                      échec WebRTC / micro ──► ended (échoué)
                      coupure réseau > 10 s ─► ended (terminé)
```

Règles :
- **Sonnerie** : 30 s maximum, avec un minuteur **côté serveur**.
- **Occupé** : si l'appelé (ou l'appelant) est déjà en appel, on répond « occupé » immédiatement. Pas de double appel ni de mise en attente.
- **Multi-onglets** : tous les sockets de l'appelé (room `userId`) sonnent. Le premier qui accepte prend l'appel, et les autres arrêtent de sonner.
- **Déconnexion** : si un participant perd son socket ou sa connexion WebRTC, on attend **10 s** (« Reconnexion… »), puis l'appel se termine. Pas d'ICE restart dans la v1.
- **Micro** : il est demandé **avant** d'envoyer l'invitation, pour ne jamais faire sonner quelqu'un pour rien. Si l'appelé refuse le micro en acceptant, l'appel passe en `échoué`.

## Historique

Une collection MongoDB `Call` :

| Champ | Type |
|---|---|
| `caller` | ObjectId → User |
| `callee` | ObjectId → User |
| `type` | `audio` \| `video` (type de départ) |
| `status` | `missed` \| `rejected` \| `completed` \| `failed` |
| `startedAt` | Date (invitation) |
| `answeredAt` | Date \| null |
| `endedAt` | Date |

Affichage dans le fil du chat privé, par exemple « 📞 Appel vocal · 2 min 13 » ou « 📞 Appel manqué ». Il n'y a pas de page « Appels » dédiée pour l'instant.

## Serveurs ICE

- Développement : STUN public de Google.
- Avant de considérer la fonctionnalité finie : **TURN Metered.ca** (offre gratuite).
- La clé Metered reste dans le `.env` du backend. Le front récupère la liste des serveurs ICE via `GET /calls/ice-servers`, protégée par JWT.

## Front

- **API WebRTC native** (`RTCPeerConnection`) dans un module à nous. simple-peer est retiré.
- Le module gère la **renégociation** dès la v1, pour que la caméra puisse être ajoutée en cours d'appel.
- Un **`CallProvider` global**, à côté du `SocketContext` : fenêtre d'appel entrant et barre « appel en cours » au-dessus de toutes les pages. L'appel survit à la navigation.
- Boutons 📞 (audio) et 🎥 (vidéo, phase 5) dans l'en-tête du chat privé.
- Pendant l'appel (audio) : **raccrocher, couper le micro, durée**.
- **Sonnerie** pour l'appelé, **tonalité d'attente** pour l'appelant, **notification système** si l'onglet est caché.
- Messages clairs si le micro est refusé ou indisponible.

## Sécurité (prérequis)

- Le socket est authentifié par **JWT** (`socket.handshake.auth.token`). L'identité de l'utilisateur vient du token, jamais d'un en-tête envoyé par le client.
- Les secrets (URI MongoDB, secret JWT, clé Metered) sont dans un `.env`, jamais dans le code.

## Tests

- La logique d'appel côté serveur est un **module pur**, séparé de socket.io, et testée automatiquement (TDD) : sonnerie, occupé, timeout, multi-onglets, déconnexion.
- La partie WebRTC se teste à la main, avec deux navigateurs, puis sur deux réseaux différents.

## Phases

0. Sécurité : JWT sur le socket, `.env`, URL d'API configurable côté front.
1. Logique d'appel serveur (TDD) et signalisation socket.
2. Prototype audio jetable entre deux onglets.
3. Intégration audio dans l'appli (provider, UI, sonnerie, historique).
4. TURN Metered et tests sur de vrais réseaux.
5. Vidéo : bouton 🎥 et caméra activable pendant l'appel.

Une branche `feature/calls`, un commit par étape validée, et un test manuel par l'utilisateur avant chaque étape suivante.
