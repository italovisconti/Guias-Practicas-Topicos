# Resolución — Patos: Strategy funcional

*Propuesta para el [ejercicio de patos](Ejercicio%20-%20Patos%20Strategy%20funcional.md).*

## Implementación

Las estrategias son funciones que cumplen un tipo común. `Duck` conserva su papel de contexto: recibe los comportamientos y delega su ejecución.

```ts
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

const noEat: EatBehavior = () => {
  console.log("No puedo comer.");
};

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
    super(flyNoWay, muteQuack, noEat);
  }

  display(): void {
    console.log("Soy un pato señuelo.");
  }
}

class OtherDuck extends Duck {
  constructor() {
    super(flyWithWings, quack, eatAnything);
  }

  display(): void {
    console.log("Soy otro pato.");
  }
}

const mallard = new MallardDuck();
mallard.performEat(Food.GRAIN, 3); // Come tres porciones de grano.
mallard.performEat(Food.BREAD);    // Rechaza el pan por su alergia.

const rubber = new RubberDuck();
rubber.performEat(Food.SEED);      // No puede comer.
rubber.performEat(Food.GRAIN, 2); // Tampoco come con cantidad.

const other = new OtherDuck();
other.performEat(Food.BREAD);     // Una porción por defecto.
other.performEat(Food.SEED, 2);   // Dos porciones.
other.performEat(Food.GRAIN);     // También acepta grano.
other.setFlyBehavior(flyNoWay);   // Cambia el vuelo en ejecución.
other.performFly();               // No puedo volar.
```

`quantity` es opcional en el contrato; las estrategias que comen usan una porción por defecto. `noEat` no necesita utilizar sus argumentos, pero quien llama a `performEat` siempre debe proporcionar una comida.

## Reflexión: tipos estructurales

Las funciones evitan crear una clase por cada algoritmo y permiten pasar o reemplazar cada estrategia directamente. La delegación y la posibilidad de intercambiar comportamientos, propias de Strategy, se mantienen.

TypeScript usa un sistema de tipos **estructural**: compara las firmas, no los nombres de los alias. Como `FlyBehavior` y `QuackBehavior` son ambos `() => void`, esta llamada compila, aunque no tenga sentido para el dominio:

```ts
mallard.setFlyBehavior(muteQuack);
```

Por tanto, los alias documentan la intención, pero no distinguen por sí solos ambas estrategias. Si fuera necesario impedir esa asignación, se podrían utilizar tipos diferenciados mediante propiedades discriminantes u otra técnica de tipado nominal.
