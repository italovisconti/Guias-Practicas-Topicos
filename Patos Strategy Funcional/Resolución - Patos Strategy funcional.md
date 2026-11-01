# Resolución — Patos: Strategy funcional

*Solución propuesta para el [Ejercicio — Patos Strategy funcional](Ejercicio%20-%20Patos%20Strategy%20funcional.md).*

## 1. Implementación

Las estrategias son funciones que cumplen un tipo común. `Duck` conserva su papel de contexto: recibe los comportamientos, los guarda y delega su ejecución.

```ts
// ─────────────────────────────────────────────────────────
// 1. Estrategias como funciones
// ─────────────────────────────────────────────────────────
type FlyBehavior = () => void;
type QuackBehavior = () => void;

const flyWithWings: FlyBehavior = () => console.log("¡Estoy volando con alas!");
const flyNoWay: FlyBehavior = () => console.log("No puedo volar.");

const quack: QuackBehavior = () => console.log("¡Quack, quack!");
const squeak: QuackBehavior = () => console.log("Squeak, squeak!");
const muteQuack: QuackBehavior = () => console.log("<< Silencio >>");

enum Food {
  GRAIN = "grano",
  BREAD = "pan",
  SEED = "semilla"
}

type EatBehavior = (food: Food, quantity?: number) => void;

const eatAnything: EatBehavior = (food, quantity = 1) => {
  console.log(`Estoy comiendo ${quantity} porción(es) de ${food}.`);
};

const eatOnlyGrain: EatBehavior = (food, quantity = 1) => {
  if (food === Food.GRAIN) {
    console.log(`Estoy comiendo ${quantity} porción(es) de ${food}.`);
  } else {
    console.log(`No puedo comer ${food} por mi alergia.`);
  }
};

// No usa sus parámetros: TypeScript permite una firma con menos argumentos.
const noEat: EatBehavior = () => {
  console.log("No puedo comer.");
};

// ─────────────────────────────────────────────────────────
// 2. Contexto: delega en la estrategia que tenga guardada
// ─────────────────────────────────────────────────────────
abstract class Duck {
  constructor(
    protected flyBehavior: FlyBehavior,
    protected quackBehavior: QuackBehavior,
    protected eatBehavior: EatBehavior
  ) {}

  abstract display(): void;

  performFly(): void {
    this.flyBehavior();
  }

  performQuack(): void {
    this.quackBehavior();
  }

  performEat(food: Food, quantity?: number): void {
    this.eatBehavior(food, quantity);
  }

  setFlyBehavior(behavior: FlyBehavior): void {
    this.flyBehavior = behavior;
  }

  setQuackBehavior(behavior: QuackBehavior): void {
    this.quackBehavior = behavior;
  }

  setEatBehavior(behavior: EatBehavior): void {
    this.eatBehavior = behavior;
  }

  swim(): void {
    console.log("Todos los patos flotan, ¡incluso los señuelos!");
  }
}

// ─────────────────────────────────────────────────────────
// 3. Patos concretos: cada uno elige sus estrategias
// ─────────────────────────────────────────────────────────
class MallardDuck extends Duck {
  constructor() {
    super(flyWithWings, quack, eatOnlyGrain);
  }

  display(): void {
    console.log("Soy un pato Mallard.");
  }
}

class RubberDuck extends Duck {
  constructor() {
    super(flyNoWay, squeak, noEat);
  }

  display(): void {
    console.log("Soy un pato de goma.");
  }
}

class DecoyDuck extends Duck {
  constructor() {
    super(flyNoWay, muteQuack, eatAnything);
  }

  display(): void {
    console.log("Soy un pato señuelo.");
  }
}

// ─────────────────────────────────────────────────────────
// 4. Uso
// ─────────────────────────────────────────────────────────
const mallard = new MallardDuck();
mallard.display();
mallard.performFly();
mallard.performQuack();
mallard.performEat(Food.GRAIN, 3); // Tiene cantidad: tres porciones.
mallard.performEat(Food.BREAD);    // Sin cantidad: rechaza el pan por alergia.

const rubber = new RubberDuck();
rubber.performEat(Food.SEED);      // No come.
rubber.performEat(Food.GRAIN, 2);  // Tampoco come, aunque le ofrezcan grano.

const decoy = new DecoyDuck();
decoy.performEat(Food.BREAD);      // Come de todo: una porción por defecto.
decoy.performEat(Food.SEED, 2);    // Come de todo: dos porciones.

// ─────────────────────────────────────────────────────────
// 5. Cambio de comportamiento en tiempo de ejecución
// ─────────────────────────────────────────────────────────
mallard.setEatBehavior(eatAnything);
mallard.performEat(Food.BREAD, 2); // Ahora sí come pan.

mallard.setFlyBehavior(flyNoWay);
mallard.performFly();              // Dejó de volar.
```

## 2. Reparto de estrategias

| Pato | Vuelo | Graznido | Comer |
| --- | --- | --- | --- |
| `MallardDuck` | `flyWithWings` | `quack` | `eatOnlyGrain` |
| `RubberDuck` | `flyNoWay` | `squeak` | `noEat` |
| `DecoyDuck` | `flyNoWay` | `muteQuack` | `eatAnything` |

`quantity` es opcional en el contrato, así que quien implementa decide qué hacer cuando no llega: `eatAnything` y `eatOnlyGrain` usan una porción por defecto, y `noEat` la ignora. Quien llama, en cambio, siempre debe indicar la comida.

## 3. Salida esperada

```text
Soy un pato Mallard.
¡Estoy volando con alas!
¡Quack, quack!
Estoy comiendo 3 porción(es) de grano.
No puedo comer pan por mi alergia.
No puedo comer.
No puedo comer.
Estoy comiendo 1 porción(es) de pan.
Estoy comiendo 2 porción(es) de semilla.
Estoy comiendo 2 porción(es) de pan.
No puedo volar.
```

## 4. Respuestas a las preguntas de reflexión

**1. ¿Qué ventaja aportan las funciones como estrategias?**

El comportamiento deja de necesitar una clase: cada algoritmo es una función o incluso una expresión lambda, y se pasa igual que cualquier otro valor. El polimorfismo de Strategy se mantiene (el contexto no sabe qué algoritmo ejecuta), pero sin `new` por estrategia ni jerarquías paralelas de clases. Con funciones sin estado, además, todas las instancias del mismo pato comparten la misma referencia y no hay objetos de comportamiento que administrar.

**2. ¿TypeScript impide cruzar un comportamiento de graznido al vuelo?**

No lo impide, y la razón merece atención: el problema aparece **recién con la versión funcional**. Antes, `FlyBehavior` exigía un método `fly()` y `QuackBehavior` un método `quack()`; como TypeScript compara estructuras, un objeto con `quack()` no podía pasar donde se esperaba `fly()`, porque le faltaba justamente `fly`. El nombre del método era lo que los distinguía. Al convertir ambos a `() => void`, la firma queda reducida a "no recibe nada y no devuelve nada" y el nombre desaparece, de modo que esta llamada compila sin errores:

```ts
mallard.setFlyBehavior(muteQuack);
```

El compilador solo verifica la forma. El alias documenta la intención para quien lee, pero no protege el dominio. Si se necesitara esa protección, habría que volver a aportar un discriminante, por ejemplo una propiedad literal distinta en cada tipo:

```ts
type FlyBehavior = { kind: "fly"; run: () => void };
type QuackBehavior = { kind: "quack"; run: () => void };
```

Otra alternativa es dejarlos como clases o interfaces con nombres de método, que es lo que el planteamiento ya hacía bien.

**3. ¿Qué recibe `this` dentro de la estrategia?**

`this.flyBehavior()` es una llamada con receptor: si la estrategia estuviera escrita con `function`, recibiría el **pato** como `this`, aunque su cuerpo no lo espere. Con arrow functions eso no ocurre, porque no tienen `this` propio y quedan atadas al ámbito donde se definieron. Por eso conviene declararlas como arrow functions: evita que el contexto del llamador se filtre dentro de la estrategia y hace que el comportamiento sea realmente independiente de `Duck`.

> [!TIP] Regla de oro
> **Strategy** responde *"cómo se hace"*. En su forma funcional, el "cómo" es un valor que se inyecta y se puede reemplazar en ejecución; el contexto solo lo invoca.
