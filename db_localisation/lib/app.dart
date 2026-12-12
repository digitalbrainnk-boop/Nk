// Application racine : thème + écran de démarrage (routage).
import 'package:flutter/material.dart';

import 'core/constantes.dart';
import 'core/theme.dart';
import 'ecrans/ecran_demarrage.dart';
import 'services/service_commandes.dart';

class AppDbLocalisation extends StatelessWidget {
  const AppDbLocalisation({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: kNomApp,
      debugShowCheckedModeBanner: false,
      theme: themeDbLocalisation(),
      // Barre d'arrêt d'alarme VISIBLE SUR TOUS LES ÉCRANS : tant que l'alarme
      // sonne, un bouton « Arrêter l'alarme » reste accessible où qu'on soit
      // dans l'app (plus besoin d'être sur l'écran Agent pour la couper).
      builder: (context, child) {
        return Stack(
          children: [
            if (child != null) child,
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: SafeArea(
                child: ValueListenableBuilder<bool>(
                  valueListenable: ServiceCommandes.instance.alarmeActive,
                  builder: (context, actif, _) =>
                      actif ? const _BarreArretAlarme() : const SizedBox.shrink(),
                ),
              ),
            ),
          ],
        );
      },
      home: const EcranDemarrage(),
    );
  }
}

/// Bandeau rouge d'arrêt de l'alarme (superposé en haut de l'écran).
class _BarreArretAlarme extends StatelessWidget {
  const _BarreArretAlarme();

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.red.shade700,
      elevation: 6,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Row(
          children: [
            const Icon(Icons.volume_up, color: Colors.white),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'Alarme en cours',
                style: TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold),
              ),
            ),
            FilledButton(
              onPressed: () => ServiceCommandes.instance.arreterAlarme(),
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: Colors.red.shade800,
              ),
              child: const Text('ARRÊTER'),
            ),
          ],
        ),
      ),
    );
  }
}
