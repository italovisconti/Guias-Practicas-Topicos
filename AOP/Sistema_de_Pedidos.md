# Ejercicio Práctico: Sistema de Pedidos

Vas a refactorizar un sistema de pedidos aplicando el enfoque **AOP** *Aspect-Oriented Programming* por diseño (SOLID + Parameter Objects + Decorator), integrando ejecución asíncrona con `async`/`await`.

### Situación Inicial

```typescript
// Código problemático: mezcla lógica de negocio con aspectos transversales
class OrderService {
  constructor(
    private orderRepo: IOrderRepository,
    private authService: IAuthorizationService,
    private logger: ILogger
  ) {}

  async createOrder(userId: string, customerId: string, items: OrderItem[]): Promise<void> {
    if (!this.authService.canExecute(userId, "CreateOrder")) {
      throw new Error("Unauthorized"); // Seguridad (REPETIDO)
    }
    this.logger.log("Creating order"); // Logging (REPETIDO)

    const order = new Order(customerId, items);
    await this.orderRepo.save(order);
  }

  async cancelOrder(userId: string, orderId: string, reason: string): Promise<void> {
    if (!this.authService.canExecute(userId, "CancelOrder")) {
      throw new Error("Unauthorized"); // Seguridad (REPETIDO)
    }
    this.logger.log("Cancelling order"); // Logging (REPETIDO)

    const order = await this.orderRepo.getById(orderId);
    order.status = "CANCELLED";
    order.cancellationReason = reason;
    await this.orderRepo.save(order);
  }

  // ... más métodos con los mismos aspectos repetidos
}
```

---

### Parte 1: Definir Commands (Parameter Objects)

Crea los **Parameter Objects** que representan las intenciones del negocio (`CreateOrder`, `CancelOrder` y `ShipOrder`). Cada comando debe:
- Tener propiedades `readonly`
- Validar sus invariantes en el constructor (por ejemplo: `items` no vacío, `reason` con al menos 10 caracteres, `trackingNumber` no vacío)

> **Pista**: Piensa en cada operación como un "mensaje" inmutable que envías al sistema.

<details>
<summary>💡 Ver solución</summary>

```typescript
class CreateOrder {
  readonly customerId: string;
  readonly items: readonly OrderItem[];

  constructor(customerId: string, items: OrderItem[]) {
    if (!customerId) throw new Error("Customer ID is required");
    if (!items || items.length === 0) throw new Error("At least one item is required");

    this.customerId = customerId;
    this.items = Object.freeze([...items]);
  }
}

class CancelOrder {
  readonly orderId: string;
  readonly reason: string;

  constructor(orderId: string, reason: string) {
    if (!orderId) throw new Error("Order ID is required");
    if (!reason || reason.trim().length < 10) {
      throw new Error("Cancellation reason must have at least 10 characters");
    }

    this.orderId = orderId;
    this.reason = reason.trim();
  }
}

class ShipOrder {
  readonly orderId: string;
  readonly trackingNumber: string;

  constructor(orderId: string, trackingNumber: string) {
    if (!orderId) throw new Error("Order ID is required");
    if (!trackingNumber) throw new Error("Tracking number is required");

    this.orderId = orderId;
    this.trackingNumber = trackingNumber;
  }
}
```

**Explicación**: Cada comando es un **objeto de datos inmutable** que garantiza su validez desde el momento en que se construye.

</details>

---

### Parte 2: Definir el Contrato Unificado e Implementar Handlers

Define la interfaz genérica asíncrona:

```typescript
interface ICommandService<TCommand extends object> {
  execute(command: TCommand): Promise<void>;
}
```

Implementa un **handler** para cada comando. Cada handler debe:
- Implementar `ICommandService<TCommand>`
- Contener **solo** la lógica de negocio (sin seguridad, sin logging, sin transacciones)
- Recibir sus dependencias por constructor (abstracciones)

<details>
<summary>💡 Ver solución</summary>

```typescript
class CreateOrderHandler implements ICommandService<CreateOrder> {
  constructor(private orderRepo: IOrderRepository) {}

  async execute(command: CreateOrder): Promise<void> {
    const order = new Order(command.customerId, [...command.items]);
    await this.orderRepo.save(order);
  }
}

class CancelOrderHandler implements ICommandService<CancelOrder> {
  constructor(private orderRepo: IOrderRepository) {}

  async execute(command: CancelOrder): Promise<void> {
    const order = await this.orderRepo.getById(command.orderId);

    if (order.status === "SHIPPED") {
      throw new Error("Cannot cancel shipped order");
    }

    order.status = "CANCELLED";
    order.cancellationReason = command.reason;
    await this.orderRepo.save(order);
  }
}

class ShipOrderHandler implements ICommandService<ShipOrder> {
  constructor(private orderRepo: IOrderRepository) {}

  async execute(command: ShipOrder): Promise<void> {
    const order = await this.orderRepo.getById(command.orderId);

    if (order.status !== "CONFIRMED") {
      throw new Error("Only confirmed orders can be shipped");
    }

    order.status = "SHIPPED";
    order.trackingNumber = command.trackingNumber;
    await this.orderRepo.save(order);
  }
}
```

**Explicación**: Cada handler tiene **una única responsabilidad** (SRP). La lógica de negocio queda aislada y es fácil de probar sin levantar infraestructura transversal.

</details>

---

### Parte 3: Crear Decorators Genéricos

Implementa dos decorators genéricos que cumplan `ICommandService<TCommand>`:
1. `LoggingCommandDecorator<TCommand extends object>` — registra inicio, duración al completar y errores usando `try / catch` alrededor de `await this.decoratee.execute(command)`
2. `SecurityCommandDecorator<TCommand extends object>` — verifica que el usuario actual tenga permisos para ejecutar `command.constructor.name` antes de delegar

> **Recuerda**: El decorator debe implementar exactamente la misma interfaz que envuelve (**LSP**).

<details>
<summary>💡 Ver solución</summary>

```typescript
class LoggingCommandDecorator<TCommand extends object>
  implements ICommandService<TCommand> {

  constructor(
    private decoratee: ICommandService<TCommand>,
    private logger: ILogger
  ) {}

  async execute(command: TCommand): Promise<void> {
    const commandName = command.constructor.name;
    const startTime = Date.now();

    this.logger.info(`Executing ${commandName}`, command);

    try {
      await this.decoratee.execute(command);
      const duration = Date.now() - startTime;
      this.logger.info(`${commandName} completed in ${duration}ms`);
    } catch (error) {
      this.logger.error(`${commandName} failed`, error);
      throw error;
    }
  }
}

class SecurityCommandDecorator<TCommand extends object>
  implements ICommandService<TCommand> {

  constructor(
    private decoratee: ICommandService<TCommand>,
    private authService: IAuthorizationService,
    private userContext: IUserContext
  ) {}

  async execute(command: TCommand): Promise<void> {
    const user = this.userContext.getCurrentUser();
    const commandName = command.constructor.name;

    if (!this.authService.canExecute(user, commandName)) {
      throw new Error(`Unauthorized: user ${user.id} cannot execute ${commandName}`);
    }

    await this.decoratee.execute(command);
  }
}
```

**Explicación**: Ambos decorators son completamente independientes del comando concreto. Si mañana agregas `RefundOrder`, ambos funcionarán automáticamente sin modificar una sola línea (**OCP**).

</details>

> [!NOTE] ¿Dónde iría el envío de correos?
> Un error frecuente es crear un `EmailNotificationDecorator<TCommand>` con `if (command instanceof CreateOrder) ... else if (command instanceof CancelOrder) ...`. Eso **viola OCP**, porque cada nuevo comando obligaría a editar el decorator. Cuando una notificación depende del tipo específico de comando, corresponde modelarla como un **decorator específico** (por ejemplo, `NotifyOnCreateOrderDecorator implements ICommandService<CreateOrder>`) o mediante **eventos de dominio**, no en un decorator genérico.

---

### Parte 4: Componer en el Composition Root

Crea una función `composeOrderController()` que:
1. Instancie los handlers base y las dependencias de infraestructura
2. Envuelva cada handler con los decorators en el orden correcto
3. Inyecte los servicios decorados en `OrderController`

> **Orden requerido** (de afuera hacia adentro): `Security → Logging → Transaction → Handler`

<details>
<summary>💡 Ver solución</summary>

```typescript
class OrderController {
  constructor(
    private createOrderService: ICommandService<CreateOrder>,
    private cancelOrderService: ICommandService<CancelOrder>,
    private shipOrderService: ICommandService<ShipOrder>
  ) {}

  async createOrder(req: Request, res: Response): Promise<void> {
    const command = new CreateOrder(
      req.body.customerId,
      req.body.items
    );

    await this.createOrderService.execute(command);
    res.json({ success: true });
  }

  async cancelOrder(req: Request, res: Response): Promise<void> {
    const command = new CancelOrder(
      req.params.orderId,
      req.body.reason
    );

    await this.cancelOrderService.execute(command);
    res.json({ success: true });
  }

  async shipOrder(req: Request, res: Response): Promise<void> {
    const command = new ShipOrder(
      req.params.orderId,
      req.body.trackingNumber
    );

    await this.shipOrderService.execute(command);
    res.json({ success: true });
  }
}

// Composition Root
function composeOrderController(): OrderController {
  const orderRepo = new SqlOrderRepository(connectionString);
  const logger = new ConsoleLogger();
  const authService = new RoleAuthorizationService();
  const userContext = new RequestUserContext();
  const transactionManager = new DbTransactionManager();

  // Helper genérico para decorar cualquier handler en el orden definido
  function decorate<T extends object>(handler: ICommandService<T>): ICommandService<T> {
    // Orden de afuera hacia adentro: Security → Logging → Transaction → Handler
    const withTransaction = new TransactionCommandDecorator(
      handler,
      transactionManager
    );

    const withLogging = new LoggingCommandDecorator(
      withTransaction,
      logger
    );

    const withSecurity = new SecurityCommandDecorator(
      withLogging,
      authService,
      userContext
    );

    return withSecurity;
  }

  return new OrderController(
    decorate(new CreateOrderHandler(orderRepo)),
    decorate(new CancelOrderHandler(orderRepo)),
    decorate(new ShipOrderHandler(orderRepo))
  );
}
```

**Explicación**: `OrderController` no sabe nada sobre seguridad, logging o transacciones; solo conoce `ICommandService<T>` y espera el resultado con `await`. Si la validación de seguridad falla, la petición se rechaza antes de registrar logs de ejecución o abrir una transacción en base de datos.

</details>
