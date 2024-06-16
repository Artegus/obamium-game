class ConsoleLogger {

    readonly #prefix: string;

    constructor(readonly prefix?: string) {
        this.#prefix = prefix ? prefix: '';
    }

    public info(message?: any) {
        console.info(this.#prefix + ' ' + message);
    }

    public error(message?: any) {
        console.error(this.#prefix + ' ' + message);
    }

    public log(message?: any) {
        console.log(this.#prefix + ' ' + message);
    }

}