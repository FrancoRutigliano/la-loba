# La Loba — Reglas

Reglas tal como se juegan en el pueblo. Son la fuente de verdad para el motor del juego en `server/`.

## 1. Mazo y jugadores

- 2 mazos de póker + 4 jokers = **108 cartas**.
- De **2 a 6** jugadores.
- Cada carta existe dos veces (una por mazo): a la otra la llamamos su **gemela**.

## 2. Preparación de cada mano

1. **Quién reparte**: en la primera mano, al azar. Después rota **en contra de las agujas del reloj**.
2. **Corte**: corta el jugador de la **derecha** del que reparte.
   - **Corte exacto**: si la parte que levanta tiene justo `9 × jugadores + 1` cartas, se le **restan 30 puntos**. Se puede quedar en negativo.
   - Ejemplo: con 3 jugadores, 28 cartas exactas.
3. **Reparto**: 9 cartas a cada uno, **intercaladas** (de a una).
4. Se da vuelta **1 carta** para empezar el **pozo**. El resto queda boca abajo como **mazo**.
5. **Arranca el que cortó**. El juego sigue en contra de las agujas del reloj y **el que repartió juega último** en la ronda.

## 3. El turno

1. **Robar** 1 carta del mazo.
   - **Excepción del pozo**: podés levantar la carta de arriba del pozo **solo si la usás en ese momento** para bajar una jugada o sopar.
2. **Bajar y sopar**: todas las jugadas y sopes que quieras, sin límite.
3. **Descartar**: siempre terminás tirando **1 carta** al pozo, aunque no hayas bajado nada.

Ejemplo: tenés 7 cartas → robás (8) → sopás una K en una pata (7) → tirás la que no te sirve (6).

**Mazo agotado**: se mezcla el pozo y se usa como mazo nuevo.

## 4. Jugadas

### Pata
- **3 cartas del mismo número y de distinto palo**.
- Ejemplo: K♠ K♥ K♦.
- El joker **no** se puede usar en patas.

### Escalera
- **3 o más cartas seguidas del mismo palo**.
- El **As** vale 1 (A-2-3) o 14 (Q-K-A), según lo que quieras armar, pero **nunca en el medio**: K-A-2 no vale.

## 5. Sopar

Sopar es agregar cartas tuyas a una jugada que ya está en la mesa, **tuya o de otro**. Se puede sopar **aunque vos todavía no hayas bajado nada**.

### En una pata
- Solo con una carta del **mismo número y mismo palo** que una que ya está en la pata, o sea, su gemela.
- Sobre K♠ K♥ K♦ entra otro K♠, K♥ o K♦. El K♣ **no** entra nunca.
- La carta sopada **va al pozo**, no queda en la pata. Por eso la pata siempre tiene 3 cartas.
- Después seguís jugando o tirás tu descarte normal.
- **Vale levantar del pozo la gemela de una pata y soparla enseguida**: la carta vuelve al pozo y ese turno no robaste nada.

### En una escalera
- Una o varias cartas en **cualquiera de las dos puntas**, hasta el As.
- Las cartas **quedan en la mesa**, en la escalera.
- Ejemplo: en la mesa está A♥ 2♥ 3♥ JK. Sopás 5♥ 6♥ 7♥ y queda A 2 3 JK 5 6 7. El joker quedó encerrado.

## 6. Joker

- Solo va en **escaleras**, reemplazando el número que falta.
- **Escalera nueva**: como mínimo **2 cartas reales**.
- **Nunca dos jokers seguidos**. Vale A-JK-3-4-JK-6; no vale JK-JK-3.
- Se puede **sopar un joker solo** en la punta de una escalera.
- **Joker libre**: si no está encerrado, el que juega lo **mueve a donde le convenga**, siempre que la escalera siga valiendo.
  - Ejemplo: en la mesa está 3♥ 4♥ JK (el joker hace de 5). Tenés el A♥: corrés el joker para que haga de 2, ponés el A y queda A JK 3 4. Ahora está encerrado.
- **Joker encerrado**: con cartas reales a ambos lados, **ya no se mueve más**.
- Ninguna carta de la mesa vuelve a la mano, **tampoco el joker**.

## 7. Cerrar la mano (tapar el pozo)

- Se gana la mano quedándose sin cartas: la **última carta se tira para tapar el pozo**.
- No se puede ganar bajando todo sin tener carta para tapar.
- **Regla especial**: si en tu turno lo que te queda en la mano es justo una jugada (por ejemplo, una pata de 3) y bajarla te dejaría sin carta para tapar:
  1. No la bajás y **pasás el turno sin tirar**, con esas cartas en la mano.
  2. En tu próximo turno robás, bajás la jugada y **tapás con la carta que robaste**.
  3. Mientras tanto, otro puede cerrar antes que vos.

## 8. Puntaje

Al cerrarse la mano:

- El que tapó suma **0**.
- Los demás suman las cartas que les quedaron en la mano:

| Carta | Puntos |
|---|---|
| 2 a 10 | su número |
| J | 11 |
| Q | 12 |
| K | 13 |
| As | 14 (en la mano siempre vale 14) |
| Joker | 15 |

- **Corte exacto**: −30 para el que cortó.
- El que llega a **100 o más** queda **eliminado**. Se sigue jugando hasta que queda uno: ese es el **ganador**.
- No hay reenganche.
