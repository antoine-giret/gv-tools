# Consignes pour Claude

## Implémentation d'une feature

Quand on demande d'implémenter une feature, suivre ces étapes dans l'ordre :

1. **Cadrer avec grill-me** : lancer le skill `grilling` (c'est lui que `/grill-me` appelle ; `grill-me` ne peut pas être lancé par Claude lui-même). Poser les questions par séries jusqu'à un accord explicite sur le périmètre. Ne pas écrire de code avant cet accord.
2. **Implémenter avec `ponytail`** (niveau `full`) : le plus petit changement complet, en réutilisant l'existant.
3. **Appliquer `react-best-practices`** à tout code React/Next.js écrit ou modifié (`apps/web`).
4. **Passer `vercel-optimize`** sur ce qui touche au rendu, au cache, aux routes ou aux données. Le projet est déployé sur Vercel : la production à partir de `main`, et un aperçu par PR. Docker ne sert qu'au développement local. Si la session n'a pas accès aux métriques Vercel, ne garder que la partie analyse du code et le signaler.

## Commits et push

- Ne jamais ajouter de ligne `Co-Authored-By` mentionnant Claude ni de ligne `Claude-Session:` dans les messages de commit, ni de mention « Generated with Claude Code » ou de lien de session dans les PR.
- Messages au format Conventional Commits (vérifié par commitlint).

## Pull requests

Le corps des PR est rédigé en français et commence par une section `## Objectif` qui détaille clairement :

- le problème ou le besoin de départ, et pour qui ;
- ce que la PR change concrètement pour l'utilisateur ou le code ;
- ce qui est volontairement hors périmètre.

Viennent ensuite `## Changements` (liste des modifications principales) et `## Tests` (comment ça a été vérifié, et ce qui ne l'a pas été). Suivre le modèle `.github/pull_request_template.md`.
