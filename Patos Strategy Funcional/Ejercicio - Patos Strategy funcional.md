# Ejercicio — Patos: Strategy funcional

El siguiente programa utiliza el patrón **Strategy** para separar los comportamientos de vuelo y graznido de las clases de patos. Cada comportamiento se representa mediante una interfaz y clases que la implementan.

### Planteamiento

```ts
interface FlyBehavior {
  fly(): void;
}

class FlyWithWings implements FlyBehavior {
  fly(): void {
    console.log("¡Estoy volando con alas!");
  }
}

class FlyNoWay implements FlyBehavior {
  fly(): void {
    console.log("No puedo volar.");
  }
}

interface QuackBehavior {
  quack(): void;
}

class Quack implements QuackBehavior {
  quack(): void {
    console.log("¡Quack, quack!");
  }
}

class Squeak implements QuackBehavior {
  quack(): void {
    console.log("Squeak, squeak!");
  }
}

class MuteQuack implements QuackBehavior {
  quack(): void {
    console.log("<< Silencio >>");
  }
}

abstract class Duck {
  constructor(
    protected flyBehavior: FlyBehavior,
    protected quackBehavior: QuackBehavior
  ) {}

  abstract display(): void;

  performFly(): void {
    this.flyBehavior.fly();
  }

  performQuack(): void {
    this.quackBehavior.quack();
  }

  setFlyBehavior(behavior: FlyBehavior): void {
    this.flyBehavior = behavior;
  }

  setQuackBehavior(behavior: QuackBehavior): void {
    this.quackBehavior = behavior;
  }

  swim(): void {
    console.log("Todos los patos flotan, ¡incluso los señuelos!");
  }
}

class MallardDuck extends Duck {
  constructor() {
    super(new FlyWithWings(), new Quack());
  }

  display(): void {
    console.log("Soy un pato Mallard.");
  }
}

class RubberDuck extends Duck {
  constructor() {
    super(new FlyNoWay(), new Squeak());
  }

  display(): void {
    console.log("Soy un pato de goma.");
  }
}

class DecoyDuck extends Duck {
  constructor() {
    super(new FlyNoWay(), new MuteQuack());
  }

  display(): void {
    console.log("Soy un pato señuelo.");
  }
}
```

### Requisitos

1. Convierte los comportamientos de vuelo y graznido en **tipos funcionales** e implementa sus estrategias como funciones, en lugar de clases.
2. Agrega el comportamiento de alimentación. Debe recibir siempre una comida y puede recibir una cantidad opcional. Solo existen tres comidas: grano, pan y semilla.
3. Implementa tres estrategias de alimentación: comer cualquier comida, comer solo grano y no comer.
4. Asigna a cada pato la estrategia que le corresponde: el Mallard es alérgico y solo come grano, el pato de goma no come y el señuelo come de todo.
5. Mantén la delegación de comportamientos desde `Duck` y permite cambiarlos dinámicamente, incluido el comportamiento de alimentación.
6. Prueba las tres estrategias, tanto con cantidad como sin ella, y muestra al menos un cambio de comportamiento en tiempo de ejecución.

> [!NOTE] Tu solución no tiene que ser idéntica a la propuesta
> En la resolución se muestra *una* forma de lograrlo. Lo importante es que cumplas los requisitos y puedas justificar cada decisión.

### Preguntas de reflexión

1. ¿Qué ventaja aporta representar las estrategias como funciones en este ejemplo?
2. Si `FlyBehavior` y `QuackBehavior` tienen la misma firma, ¿impide TypeScript asignar un comportamiento de graznido al vuelo? ¿Por qué?
3. `performFly` invoca la estrategia con `this.flyBehavior()`. Si esa estrategia estuviera escrita con `function` y usara `this`, ¿qué recibiría?

---

> [!TIP] Solución
> La resolución paso a paso está en [Resolución — Patos Strategy funcional](Resoluci%C3%B3n%20-%20Patos%20Strategy%20funcional.md).
