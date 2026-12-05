# Concept2 Logbook

## Présentation

Le [Logbook Concept2](https://log.concept2.com) garde toutes les séances de votre RowErg, SkiErg et BikeErg : ErgData, la clé USB du PM5 ou le site les y envoient. Cette intégration le lit par l’API officielle du Logbook et apporte dans Gladys :

- la **dernière séance** : distance, temps, allure, calories, fréquence cardiaque, cadence et machine ;
- vos **mètres** du jour, de la semaine, du mois, de la saison (de mai à avril) et depuis le début ;
- vos **records personnels** sur les épreuves types des classements Concept2 (500 m, 2 000 m, 5 000 m, 30 min…) ;
- les **défis Concept2** en cours et à venir (Holiday Challenge, Global Marathon…).

Gladys lit seulement votre Logbook : elle n’ajoute, ne modifie et ne supprime jamais une séance.

![Les widgets Dernière séance, Totaux, Records personnels et Défis Concept2, sur un Logbook inventé (illustration générée, pas une capture d’écran)](https://raw.githubusercontent.com/William-De71/gladys-concept2-logbook/main/docs/assets/widgets.fr.png)

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Un compte Logbook Concept2 gratuit (celui d’ErgData), avec vos séances.
- Un accès Internet depuis Gladys.
- L’un de ces deux accès :
  - **un jeton personnel** (le plus simple, conseillé par Concept2 pour un usage personnel) : connectez-vous sur [log.concept2.com](https://log.concept2.com), ouvrez **Edit Profile > Applications**, générez un jeton pour « Concept2 Logbook API integration » et copiez-le ;
  - **votre propre client OAuth** : dans le portail des clés d’API de [log.concept2.com/developers](https://log.concept2.com/developers/documentation/), créez un client avec les autorisations `user:read` et `results:read` et l’URL de redirection `https://my.gladysassistant.com/redirect/oauth`. Lire les données ne demande aucune validation de Concept2.

## Configuration

1. Installez l’intégration depuis **Intégrations** (Concept2 Logbook).
2. Collez votre **jeton personnel** et enregistrez. Ou saisissez le **Client ID** et le **Client Secret** de votre client OAuth, enregistrez, puis appuyez sur **Se connecter avec Concept2** et acceptez.
3. Le statut affiche « Connecté au Logbook Concept2 (votre prénom) ».
4. Dans l’onglet **Découverte**, ajoutez l’appareil « Concept2 <prénom> ».

| Champ                | Par défaut            | Rôle                                                                        |
| -------------------- | --------------------- | --------------------------------------------------------------------------- |
| Jeton personnel      |                       | Le jeton de votre Logbook. Quand il est saisi, le client OAuth est ignoré.  |
| Client ID / Secret   |                       | Votre propre client OAuth, puis le bouton de connexion.                     |
| Fréquence de lecture | Toutes les 30 minutes | À quelle fréquence Gladys demande les nouvelles séances (15, 30 ou 60 min). |
| Langue des textes    | Automatique           | Noms de l’appareil et des fonctionnalités, machines, scènes et statut.      |

Chaque lecture est une seule requête sur ce qui a changé depuis la précédente ; tout le Logbook est relu une fois par jour, pour voir les séances supprimées. Les défis publics sont lus toutes les six heures. Le jeton ou le client restent dans Gladys ; seuls votre prénom et vos résultats sont gardés, dans les données de l’intégration.

## Utilisation

### Appareils

Un appareil par Logbook, « Concept2 <prénom> », en lecture seule :

- **Dernière séance** : distance (m), durée (min), allure (secondes aux 500 m, aux 1 000 m sur BikeErg), calories (kcal), fréquence cardiaque moyenne (bpm), cadence (coups ou tours par minute), machine.
- **Mètres aujourd’hui** (m), **distance de la semaine, du mois, de la saison et totale** (km), **séances de la semaine**.

Une valeur absente de la séance (pas de ceinture cardio, saisie sur le site) n’est pas publiée. Les semaines commencent le lundi, dans le fuseau horaire de Gladys.

### Scènes

Déclencheurs :

- **Concept2 : séance enregistrée** : une nouvelle séance est arrivée dans le Logbook. Filtre : machine. Variables : distance, temps, allure, calories, fréquence cardiaque, cadence, facteur de traînée, épreuve type, résumé.
- **Concept2 : record personnel** : la nouvelle séance est votre meilleure sur une épreuve type (2 000 m, 30 min… d’une traite, comme dans les classements Concept2) sur cette machine, ou votre première. Filtres : machine, épreuve. Variables : temps, record précédent, amélioration, résumé.
- **Concept2 : cap franchi** : vos mètres depuis le début ont dépassé un nouveau million, ou ceux de la saison une nouvelle centaine de milliers. Filtre : total ou saison.
- **Concept2 : défi lancé** : un nouveau défi Concept2 a commencé (sans compte).

La première lecture sert de référence : aucun déclencheur ne rejoue votre historique, et une séance de plus de deux jours n’est pas annoncée.

Action **Concept2 : lire le résumé du Logbook** : la dernière séance, les mètres du jour, de la semaine, du mois, de la saison et au total, votre record 2 000 m RowErg et une phrase de résumé, depuis la mémoire, sans requête.

Exemples :

- « Séance enregistrée », RowErg → éteindre le ventilateur du salon et envoyer « {{triggerEvent.data.summary}} ».
- « Record personnel », épreuve 2 000 m → jouer une fanfare sur l’enceinte.
- « Cap franchi », total → notifier « {{triggerEvent.data.summary}} ».

### Widgets

- **Dernière séance** : six tuiles (distance, temps, allure, cadence, fréquence cardiaque, calories), la semaine en cours et un bouton **Synchroniser**.
- **Totaux Concept2** : les kilomètres des douze dernières semaines en barres et les totaux de la semaine, du mois, de la saison et cumulé (réglage : machine).
- **Records personnels** : votre meilleur résultat sur chaque épreuve type d’une machine (réglage : RowErg, SkiErg ou BikeErg).
- **Défis Concept2** : les défis en cours et ceux qui commencent dans les 30 jours, avec leur lien.

## Dépannage

- **« Collez un jeton personnel de votre Logbook, ou saisissez votre client OAuth »** : rien n’est encore saisi ; voir Prérequis.
- **« Concept2 a refusé le jeton personnel »** : le jeton a été révoqué ou mal recopié. Générez-en un nouveau dans le Logbook et collez-le.
- **« Concept2 a refusé la connexion »** (OAuth) : appuyez de nouveau sur **Se connecter avec Concept2**. Vérifiez que l’URL de redirection du client est exactement `https://my.gladysassistant.com/redirect/oauth`.
- **Une séance manque** : elle arrive à la lecture suivante (au plus l’intervalle choisi). Appuyez sur **Synchroniser** dans le widget ou la configuration.
- **Pas de record sur une épreuve** : seules les épreuves d’une traite d’une distance ou d’une durée exacte comptent, comme dans les classements Concept2 (un 2 000 m programmé sur le moniteur, pas un Just Row de 2 000 m).
- **Diagnostic** (écran de configuration) écrit un résumé anonymisé dans l’onglet **Journaux**, à joindre à un rapport de bug. En mode développeur, `DEBUG=gladys-integration-sdk` ajoute les journaux du SDK.
